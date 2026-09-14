import { describe, expect, it, vi } from 'vitest';

function navigateToEvidence(navigation, entityType, entityId) {
  navigation.navigate('EvidenceCapture', {
    entityType,
    entityId,
    evidenceType: 'PHOTO',
  });
}

describe('field evidence navigation contract', () => {
  it('attaches plot evidence to the existing plot ID', () => {
    const navigation = { navigate: vi.fn() };
    navigateToEvidence(navigation, 'PLOT', 'plot-123');

    expect(navigation.navigate).toHaveBeenCalledWith('EvidenceCapture', {
      entityType: 'PLOT',
      entityId: 'plot-123',
      evidenceType: 'PHOTO',
    });
  });

  it('attaches survey evidence to the persisted survey ID', () => {
    const navigation = { navigate: vi.fn() };
    navigateToEvidence(navigation, 'SURVEY', 'srv-123');

    expect(navigation.navigate).toHaveBeenCalledWith('EvidenceCapture', {
      entityType: 'SURVEY',
      entityId: 'srv-123',
      evidenceType: 'PHOTO',
    });
  });
});
