import { describe, expect, it, vi } from 'vitest';

function makeNavigation() {
  return { navigate: vi.fn() };
}

function captureEvidence(navigation, entityType, entityId) {
  navigation.navigate('EvidenceCapture', {
    entityType,
    entityId,
    evidenceType: 'PHOTO',
  });
}

describe('evidence capture navigation contract', () => {
  it('uses the plot ID and PLOT entity type', () => {
    const navigation = makeNavigation();
    captureEvidence(navigation, 'PLOT', 'plot-123');
    expect(navigation.navigate).toHaveBeenCalledWith('EvidenceCapture', {
      entityType: 'PLOT',
      entityId: 'plot-123',
      evidenceType: 'PHOTO',
    });
  });

  it('uses the survey ID and SURVEY entity type', () => {
    const navigation = makeNavigation();
    captureEvidence(navigation, 'SURVEY', 'srv-123');
    expect(navigation.navigate).toHaveBeenCalledWith('EvidenceCapture', {
      entityType: 'SURVEY',
      entityId: 'srv-123',
      evidenceType: 'PHOTO',
    });
  });
});
