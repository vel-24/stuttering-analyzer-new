import { confidenceSummary } from "../utils/confidence.js";

export default function ConfidenceNotice({ segments }) {
  const { total, uncertain } = confidenceSummary(segments);
  if (!total) return null;
  return (
    <div className="notice notice-warn" role="note">
      <span>i</span>
      <div>
        {uncertain > 0 ? (
          <><strong>{uncertain} of {total} segment{total === 1 ? "" : "s"} marked Uncertain.</strong> The model was close to its decision line there, so treat those results with extra care. </>
        ) : (
          <>All segments were classified with clear confidence. </>
        )}
        This is a screening aid, not a clinical diagnosis. Disfluency types (especially blocks) are the hardest to detect automatically, so please check results against what you hear, and for clinical decisions consult a speech-language pathologist.
      </div>
    </div>
  );
}
