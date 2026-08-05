import { SurveyList, type SurveyListItem } from "@/components/survey-list";
import { surveys, plots, farmerName } from "@/lib/mock-data";

function cropForPlot(plotId: string | null): string | null {
  if (!plotId) return null;
  return plots.find((p) => p.plot_id === plotId)?.primary_crop ?? null;
}

export default function SurveysPage() {
  const items: SurveyListItem[] = surveys.map((s) => ({
    survey_id: s.survey_id,
    farmer_name: farmerName(s.farmer_id),
    crop: cropForPlot(s.plot_id),
    estimated_yield_kg: s.estimated_yield_kg,
    pest_infestation_level: s.pest_infestation_level,
    created_at: s.created_at,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Surveys
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {surveys.length} collected · filter by crop and pest level
        </p>
      </div>

      <SurveyList surveys={items} />
    </div>
  );
}
