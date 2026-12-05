// Survey screen: resolve a schema and persist a proof-backed local survey record.
import React, { useEffect, useState } from 'react';
import { Alert, View, ActivityIndicator, Text } from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { DEFAULT_SURVEY_SCHEMA } from '@agri-field/shared';
import FormRenderer from './FormRenderer';
import { db } from '../../core/database';
import { getUserId } from '../../core/session';
import { generateSurveyProofV2 } from '../../utils/merkle';
import { MarketplaceClient } from '../marketplace/MarketplaceClient';

const marketplaceClient = new MarketplaceClient(db);

export default function SurveyFormScreen({ demoMode = false }) {
  const route = useRoute();
  const navigation = useNavigation();
  const { farmerId, plotId } = route.params || {};
  const [schema, setSchema] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      if (demoMode) { if (active) setSchema(DEFAULT_SURVEY_SCHEMA); return; }
      try {
        const remote = await marketplaceClient.fetchLatestSchema('default_schema');
        if (active) setSchema(remote?.fields ? remote : DEFAULT_SURVEY_SCHEMA);
      } catch {
        if (active) setSchema(DEFAULT_SURVEY_SCHEMA);
      }
    })();
    return () => { active = false; };
  }, [demoMode]);

  const handleSubmit = async (formData, durationSeconds) => {
    setSaving(true);
    try {
      const agentId = demoMode ? 'demo-local-agent' : await getUserId();
      if (!agentId) throw new Error('authenticated_user_context_required');
      if (!farmerId) throw new Error('farmer_context_required');
      const surveyId = `srv_${Date.now()}`;
      const createdAt = new Date().toISOString();
      const normalizedAnswers = {};
      for (const field of schema.fields || []) {
        if (!Object.prototype.hasOwnProperty.call(formData, field.id)) continue;
        const value = formData[field.id];
        if (field.type === 'number') {
          normalizedAnswers[field.id] = value === null || value === '' ? null : Number(value);
          if (normalizedAnswers[field.id] !== null && !Number.isFinite(normalizedAnswers[field.id])) throw new Error(`invalid_survey_number:${field.id}`);
        } else if (field.type === 'boolean') normalizedAnswers[field.id] = value === true || value === 'true';
        else normalizedAnswers[field.id] = value;
      }
      const formDataJson = JSON.stringify(normalizedAnswers);
      const estimatedYield = Number(normalizedAnswers.estimated_yield_kg ?? 0);
      if (!Number.isFinite(estimatedYield) || estimatedYield < 0) throw new Error('invalid_estimated_yield_kg');
      const actualHarvest = normalizedAnswers.actual_harvest_kg === undefined || normalizedAnswers.actual_harvest_kg === '' ? null : Number(normalizedAnswers.actual_harvest_kg);
      if (actualHarvest !== null && (!Number.isFinite(actualHarvest) || actualHarvest < 0)) throw new Error('invalid_actual_harvest_kg');
      const surveySnapshot = {
        survey_id: surveyId, plot_id: plotId ?? null, farmer_id: farmerId, agent_id: agentId,
        schema_id: schema.schema_id || 'default_schema', schema_version: schema.version || 1,
        estimated_yield_kg: estimatedYield, actual_harvest_kg: actualHarvest,
        pest_infestation_level: normalizedAnswers.pest_infestation_level ?? null,
        survey_duration_seconds: durationSeconds, form_data_json: formDataJson,
        confidence_rating: normalizedAnswers.confidence_rating || 'HIGH',
        photo_manifest_json: null, gps_latitude: null, gps_longitude: null, gps_accuracy_meters: null,
      };
      const merkleHash = await generateSurveyProofV2(surveySnapshot);
      await db.query('surveys').insert({
        ...surveySnapshot, merkle_proof_hash: merkleHash, created_at: createdAt,
        updated_at: createdAt, sync_status: 'PENDING',
      });
      Alert.alert(
        demoMode ? 'Demo survey saved locally' : 'Survey Saved',
        demoMode ? 'This sample survey remains on this device and will never sync.' : 'The survey is stored offline and queued for sync. You can attach photo evidence now.',
        [{ text: 'OK', onPress: () => navigation.navigate('SurveyList') }],
      );
    } catch (err) {
      console.error('Survey save error:', err);
      Alert.alert('Survey save failed', String(err?.message || err));
    } finally { setSaving(false); }
  };

  if (!schema) return <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><ActivityIndicator size="large" color="#2e7d32" /><Text style={{ marginTop: 12 }}>Loading survey form…</Text></View>;
  return <FormRenderer schema={schema} initialValues={{}} loading={saving} onSubmit={handleSubmit} onCancel={() => navigation.goBack()} />;
}
