// The four Learner Mode number files, imported at build time. Every number on /wispr-flow comes from these
// (docs/CONTRACTS.md, "The numbers"); a null shows as "not run", and status "placeholder" shows "Not run in this round".
// JSON imports widen literals (0.86, 1, "placeholder") and type empty arrays as never[], hence the casts.
import benchRaw from "../../../../content/wispr-bench.json";
import kidRaw from "../../../../content/kid-model.json";
import judgeRaw from "../../../../content/learner-judge.json";
import engineRaw from "../../../../content/learner-engine.json";
import type { KidModelFile, LearnerEngineFile, LearnerJudgeFile, WisprBench } from "@/lib/learner/content-types";

export interface WfData {
  bench: WisprBench;
  kid: KidModelFile;
  judge: LearnerJudgeFile;
  engine: LearnerEngineFile;
  /** true only for the local design fixture (?fixture in development); the page then says so loudly */
  fixture?: boolean;
}

export const REAL: WfData = {
  bench: benchRaw as unknown as WisprBench,
  kid: kidRaw as unknown as KidModelFile,
  judge: judgeRaw as unknown as LearnerJudgeFile,
  engine: engineRaw as unknown as LearnerEngineFile,
};

/** Where the committed files live on GitHub, for the downloads and the model card link. */
export const REPO = "https://github.com/Zugzwang-world/tutor-nani-bharat";
export const blob = (path: string) => `${REPO}/blob/main/${path}`;
export const raw = (path: string) => `https://raw.githubusercontent.com/Zugzwang-world/tutor-nani-bharat/main/${path}`;
