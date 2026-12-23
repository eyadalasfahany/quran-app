import { reportedBadgeId } from './badge-report-id';

describe('reportedBadgeId', () => {
  it('keeps the catalog id of an ordinary badge', () => {
    expect(reportedBadgeId('pages.total.100')).toBe('pages.total.100');
  });

  it('reports a dhikr badge by its count only', () => {
    expect(reportedBadgeId('dhikr.some-unit.100')).toBe('dhikr.100');
  });

  it('never reports a quiz badge (ADR 0140: what a person knows stays on the phone)', () => {
    expect(reportedBadgeId('quiz.run.10')).toBeNull();
    expect(reportedBadgeId('quiz.category.fixture-category-1.50')).toBeNull();
  });
});
