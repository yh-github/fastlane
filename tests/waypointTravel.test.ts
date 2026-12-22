import { describe, it, expect, beforeEach } from 'vitest';
import { loadCampaign } from '../src/engine/dataLoader';
import { buildAdjacencyMap, findShortestPath, buildEdgeWaypointMap, calculateTravelHours } from '../src/graphics/pathfinding';
import { handleMoveAction } from '../src/engine/actions/movementActions';
import { createInitialGameState, type GameState, type PlayerState } from '../src/engine/gameState';
import { Random } from '../src/utils/rng';

describe('Waypoint Travel & Distance Model', () => {
  let campaign: any;
  let state: GameState;
  let player: PlayerState;

  beforeEach(async () => {
    campaign = await loadCampaign('1990_classic_floppy');
    state = createInitialGameState(
      campaign,
      [{ name: 'Jones', isAi: false, goals: { wealth: 100, happiness: 100, education: 100, career: 100 } }],
      'node_low_cost',
      {},
      42
    );
    player = state.players[0];
  });

  describe('Campaign Map Topology & Waypoint Calibration', () => {
    it('contains exactly 13 edges that sum to the authentic 170-waypoint perimeter', () => {
      expect(campaign.map.edges).toBeDefined();
      expect(campaign.map.edges.length).toBe(13);

      const totalWaypoints = campaign.map.edges.reduce((sum: number, edge: any) => sum + edge.waypoints, 0);
      expect(totalWaypoints).toBe(170);
    });

    it('verifies specific authentic segment distances', () => {
      const edgeMap = buildEdgeWaypointMap(campaign.map.edges);

      // Rent Office -> Low-Cost Housing is the shortest segment (7 waypoints)
      expect(edgeMap.get('node_rent->node_low_cost')).toBe(7);
      expect(edgeMap.get('node_low_cost->node_rent')).toBe(7);

      // Hi-Tech U -> Employment Office is the longest segment (24 waypoints)
      expect(edgeMap.get('node_university->node_employment')).toBe(24);

      // Low Cost -> Pawn Shop is 13 waypoints
      expect(edgeMap.get('node_low_cost->node_pawn_shop')).toBe(13);

      // Employment -> Factory is 8 waypoints
      expect(edgeMap.get('node_employment->node_factory')).toBe(8);
    });
  });

  describe('Shortest Path & Travel Time Calculation', () => {
    it('calculates exact walking hours for all key pairs along the ring', () => {
      const adj = buildAdjacencyMap(campaign.map.nodes);
      const edgeWeights = buildEdgeWaypointMap(campaign.map.edges);

      const testPairs = [
        { from: 'node_low_cost', to: 'node_rent', expectedWaypoints: 7, expectedWalkHours: 7 / 14 },
        { from: 'node_low_cost', to: 'node_pawn_shop', expectedWaypoints: 13, expectedWalkHours: 13 / 14 },
        { from: 'node_low_cost', to: 'node_bank', expectedWaypoints: 51, expectedWalkHours: 51 / 14 },
        { from: 'node_low_cost', to: 'node_factory', expectedWaypoints: 64, expectedWalkHours: 64 / 14 },
        { from: 'node_university', to: 'node_employment', expectedWaypoints: 24, expectedWalkHours: 24 / 14 },
      ];

      for (const pair of testPairs) {
        const path = findShortestPath(adj, pair.from, pair.to, edgeWeights);
        expect(path.found).toBe(true);
        expect(path.totalWaypoints).toBe(pair.expectedWaypoints);

        const walkHours = calculateTravelHours(path, campaign.config.mapRules);
        expect(walkHours).toBeCloseTo(pair.expectedWalkHours, 4);
      }
    });

    it('deducts exact walking hours plus building entry cost in handleMoveAction', () => {
      player.hoursRemaining = 60;
      const initialHours = player.hoursRemaining;

      const context = {
        state,
        campaign,
        rules: state.rules,
        turn: state.turn,
        rng: new Random(123),
      };
      const replayContext = { playerDecisions: [] };

      // Move from Low-Cost Housing to Factory:
      // Walk: 64 waypoints / 14 = 4.5714h
      // Entry: 2.0h
      // Total: 6.5714h
      const result = handleMoveAction(player, { type: 'move', nodeId: 'node_factory' }, context as any, replayContext as any);
      expect(result.nextPlayer.position).toBe('node_factory');

      const expectedDeduction = (64 / 14) + 2.0;
      expect(initialHours - result.nextPlayer.hoursRemaining).toBeCloseTo(expectedDeduction, 4);
    });

    it('starts a walk with any time left and stops where the hours run out', () => {
      player.position = 'node_low_cost';
      player.hoursRemaining = 0.5; // Less than walk cost (4.57h) or entry cost (2.0h)

      const context = {
        state,
        campaign,
        rules: state.rules,
        turn: state.turn,
        rng: new Random(123),
      };
      const replayContext = { playerDecisions: [] };

      const result = handleMoveAction(player, { type: 'move', nodeId: 'node_factory' }, context as any, replayContext as any);
      expect(result.nextPlayer.position).toBe('node_rent'); // The first stop on the way
      expect(result.nextPlayer.turnFlags.enteredBuildingThisTurn).toBeUndefined();
      expect(result.nextPlayer.hoursRemaining).toBe(0);
      expect(result.actionLog).toBeUndefined();
    });

    it('rejects move when player has 0 hours remaining', () => {
      player.position = 'node_low_cost';
      player.hoursRemaining = 0;

      const context = {
        state,
        campaign,
        rules: state.rules,
        turn: state.turn,
        rng: new Random(123),
      };
      const replayContext = { playerDecisions: [] };

      const result = handleMoveAction(player, { type: 'move', nodeId: 'node_factory' }, context as any, replayContext as any);
      expect(result.nextPlayer.position).toBe('node_low_cost');
      expect(result.nextPlayer.hoursRemaining).toBe(0);
      expect(result.actionLog).toEqual({ key: 'action.error.notEnoughTime' });
    });
  });

  describe('Reversibility via Configuration', () => {
    it('reverts cleanly to legacy hop-based movement when movementCostModel is set to hops', () => {
      const legacyCampaign = structuredClone(campaign);
      legacyCampaign.config.mapRules.movementCostModel = 'hops';
      legacyCampaign.config.mapRules.movementCostPerNode = 0.5;

      const adj = buildAdjacencyMap(legacyCampaign.map.nodes);
      const edgeWeights = buildEdgeWaypointMap(legacyCampaign.map.edges);
      const path = findShortestPath(adj, 'node_low_cost', 'node_factory', edgeWeights);

      // 5 hops * 0.5h = 2.5h walk
      const walkHours = calculateTravelHours(path, legacyCampaign.config.mapRules);
      expect(walkHours).toBe(2.5);

      player.hoursRemaining = 60;
      const context = {
        state,
        campaign: legacyCampaign,
        rules: state.rules,
        turn: state.turn,
        rng: new Random(123),
      };
      const replayContext = { playerDecisions: [] };

      const result = handleMoveAction(player, { type: 'move', nodeId: 'node_factory' }, context as any, replayContext as any);
      expect(result.nextPlayer.position).toBe('node_factory');
      // 2.5h walk + 2.0h entry = 4.5h total deduction
      expect(60 - result.nextPlayer.hoursRemaining).toBeCloseTo(4.5, 4);
    });
  });

  describe('Authentic Curved Path Geometry & Waypoint Interpolation', () => {
    it('defines authenticNodes for all 13 buildings with valid coordinates within 1200x800 bounds', () => {
      expect(campaign.map.authenticNodes).toBeDefined();
      const nodeKeys = Object.keys(campaign.map.authenticNodes);
      expect(nodeKeys.length).toBe(13);

      for (const node of campaign.map.nodes) {
        const authCoord = campaign.map.authenticNodes[node.id];
        expect(authCoord, `Missing authenticNodes coordinate for ${node.id}`).toBeDefined();
        expect(authCoord.x).toBeGreaterThan(0);
        expect(authCoord.x).toBeLessThan(1200);
        expect(authCoord.y).toBeGreaterThan(0);
        expect(authCoord.y).toBeLessThan(800);
      }
    });

    it('contains polyline paths for all 13 edges accounting for all 170 SCI waypoints', () => {
      let totalIntermediateWaypoints = 0;
      const seenIndices = new Set<number>();

      for (const edge of campaign.map.edges) {
        expect(edge.path).toBeDefined();
        expect(edge.path.length).toBe(edge.waypoints - 1);
        totalIntermediateWaypoints += edge.path.length;

        for (const wp of edge.path) {
          expect(wp.index).toBeGreaterThanOrEqual(1);
          expect(wp.index).toBeLessThanOrEqual(170);
          expect(seenIndices.has(wp.index)).toBe(false);
          seenIndices.add(wp.index);

          expect(wp.x).toBeGreaterThan(0);
          expect(wp.x).toBeLessThan(1200);
          expect(wp.y).toBeGreaterThan(0);
          expect(wp.y).toBeLessThan(800);
        }
      }

      // 157 intermediate waypoints + 13 building nodes = 170 total
      expect(totalIntermediateWaypoints).toBe(157);
      expect(seenIndices.size).toBe(157);
    });

    it('verifies smooth spacing between successive waypoints along the curved perimeter', () => {
      for (const edge of campaign.map.edges) {
        for (let i = 0; i < edge.path.length - 1; i++) {
          const p1 = edge.path[i];
          const p2 = edge.path[i + 1];
          const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
          // Scaled ~6px steps at 3.75x/4.0x average ~22.75px (min 15px, max 27.5px), never jumping unexpectedly
          expect(dist).toBeGreaterThanOrEqual(14);
          expect(dist).toBeLessThanOrEqual(28);
        }
      }
    });
  });
});
