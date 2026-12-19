import type { RecommendationRow, SurveyResponse } from "../data/types";
import type { GroupNeedProfile } from "./needs";

export interface SeasonResultsProjection {
  counts: { responses: number; crisis: number };
  needs: GroupNeedProfile;
  recommendations: RecommendationRow[];
}

/** Leader-facing results carry aggregates only: no member name and no raw free text. */
export function projectSeasonResults(
  responses: Pick<SurveyResponse, "crisis_flag">[],
  profile: GroupNeedProfile,
  recommendations: RecommendationRow[],
): SeasonResultsProjection {
  return {
    counts: {
      responses: responses.length,
      crisis: responses.filter((r) => r.crisis_flag).length,
    },
    needs: profile,
    recommendations,
  };
}
