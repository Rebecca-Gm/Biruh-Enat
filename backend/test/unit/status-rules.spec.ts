import { CaseStatus as S, Role as R } from '@prisma/client';
import { findTransition } from '../../src/common/status-rules';

describe('status transitions (FR-CASE-010, AC-21)', () => {
  it('allows the normal path', () => {
    expect(findTransition(S.RECEIVED, S.INITIAL_SCREENING)).toBeDefined();
    expect(findTransition(S.INITIAL_SCREENING, S.ASSIGNED)).toBeDefined();
    expect(findTransition(S.ASSIGNED, S.SUPPORT_IN_PROGRESS)).toBeDefined();
    expect(findTransition(S.SUPPORT_IN_PROGRESS, S.RESOLVED)).toBeDefined();
    expect(findTransition(S.RESOLVED, S.CLOSED)).toBeDefined();
  });

  it('refuses skipping and rollback', () => {
    expect(findTransition(S.RECEIVED, S.RESOLVED)).toBeUndefined();
    expect(findTransition(S.RECEIVED, S.ASSIGNED)).toBeUndefined();
    expect(findTransition(S.CLOSED, S.ASSIGNED)).toBeUndefined();
    expect(findTransition(S.RESOLVED, S.INITIAL_SCREENING)).toBeUndefined();
  });

  it('screeners cannot start support', () => {
    expect(findTransition(S.ASSIGNED, S.SUPPORT_IN_PROGRESS).roles).not.toContain(R.SCREENER);
  });
});
