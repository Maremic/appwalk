import type { Page } from 'playwright';
import type { ExpectationObservation, ExpectationStatus, StepResult } from '../types.js';

export interface LoopStep {
  toolCall?: { name: string; input: Record<string, unknown> };
  result?: StepResult;
  error?: string;
  finalText?: string;
  safetyBlocked?: number;
}

export type FlowOutcome = 'as_expected' | 'problem' | 'not_tested';

export interface FlowResult {
  /** Indices into the returned `history` array — inclusive range covering just this flow's steps. */
  startIndex: number;
  endIndex: number;
  finalText: string;
  title?: string;
  verified: boolean;
  /** The agent's own judgement of how the application behaved, given when it completed the flow. */
  outcome: FlowOutcome;
  /** What the agent says is wrong, when the outcome is `problem`. */
  problem?: string;
  /** URL captured at the flow's starting point, which may differ from the CLI's root URL. */
  startUrl: string;
  /** The page the flow started on. */
  startSnapshot: string;
}

export type LoopStopReason = 'completed' | 'agent_stopped' | 'budget_exhausted' | 'no_progress' | 'error' | 'cancelled';

export interface LoopResult {
  history: LoopStep[];
  /** One entry per flow the agent completed with `flowComplete`. Ending a turn in plain text ends the exploration and
   * adds no flow. */
  flows: FlowResult[];
  /** True if the loop stopped because it ran out of step budget. */
  exhausted: boolean;
  stopReason: LoopStopReason;
  /** Why the exploration ended early, when `stopReason` is `error`. The flows completed before it are still in
   * `flows`: an error ends the exploration, it does not erase what it had already found. */
  error?: string;
  expectationResults: ExpectationResult[];
  /** The page actually active when the loop ended — the same page it was called with, unless an action
   * (a new tab, a reopened browser) switched it. The caller must close this page's browser, not
   * necessarily the one it originally passed in. */
  finalPage: Page;
}

export interface ExpectationResult {
  expectationIndex: number;
  text: string;
  status: ExpectationStatus;
  observations: Array<ExpectationObservation & { flowIndex: number; historyIndex: number }>;
}
