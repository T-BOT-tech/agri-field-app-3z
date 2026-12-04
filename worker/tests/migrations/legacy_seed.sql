INSERT INTO farmers
  (farmer_id, first_name, last_name, village_name, qr_code_hash)
VALUES
  ('farmer-wrangler-1', 'Aster', 'Bekele', 'Kebele 01', 'qr-wrangler-1');

INSERT INTO plots
  (plot_id, farmer_id, area_hectares, geometry_type, geojson_data)
VALUES
  ('plot-wrangler-1', 'farmer-wrangler-1', 1.25, 'Polygon', '{"type":"Polygon"}');

INSERT INTO surveys
  (survey_id, plot_id, farmer_id, agent_id, schema_id, schema_version,
   survey_duration_seconds, form_data_json, merkle_proof_hash)
VALUES
  ('survey-wrangler-1', 'plot-wrangler-1', 'farmer-wrangler-1', 'agent-wrangler-1',
   'crop-survey', 1, 120, '{}', 'proof-wrangler-1');
