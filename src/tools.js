import PredictRank from "./pages/PredictRank";
import PredictMarks from "./pages/PredictMarks";
import CollegePredictor from "./pages/CollegePredictor";
import OptionEntry from "./pages/OptionEntry";
import CounsellingGuide from "./pages/CounsellingGuide";

export const TOOLS = [
  {
    id: "rank",
    nav: "Rank",
    title: "Predict Rank",
    desc: "Your KCET and PUC marks, turned into a rank range.",
    page: PredictRank,
    live: true,
  },
  {
    id: "marks",
    nav: "Marks",
    title: "Predict Marks",
    desc: "Pick a target rank, see the KCET marks it takes.",
    page: PredictMarks,
    live: true,
  },
  {
    id: "college",
    nav: "Colleges",
    title: "College Predictor",
    desc: "See which colleges your rank can reach.",
    page: CollegePredictor,
    live: false,
  },
  {
    id: "options",
    nav: "Options",
    title: "Option Entry",
    desc: "Build and order your college list.",
    page: OptionEntry,
    live: false,
  },
  {
    id: "guide",
    nav: "Guide",
    title: "Counselling Guide",
    desc: "Every KEA step, explained simply.",
    page: CounsellingGuide,
    live: false,
  },
];

export const LIVE_TOOLS = TOOLS.filter((t) => t.live);
