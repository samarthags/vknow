import { FaChartLine, FaCalculator, FaUniversity, FaListOl, FaBookOpen } from "react-icons/fa";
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
    desc: "Enter your KCET and PUC marks, get a rank range.",
    icon: FaChartLine,
    page: PredictRank,
    live: true,
  },
  {
    id: "marks",
    nav: "Marks",
    title: "Predict Marks",
    desc: "Pick a target rank, see the KCET marks you need.",
    icon: FaCalculator,
    page: PredictMarks,
    live: true,
  },
  {
    id: "college",
    nav: "Colleges",
    title: "College Predictor",
    desc: "See which colleges your rank can reach.",
    icon: FaUniversity,
    page: CollegePredictor,
    live: false,
  },
  {
    id: "options",
    nav: "Options",
    title: "Option Entry",
    desc: "Build and order your college list.",
    icon: FaListOl,
    page: OptionEntry,
    live: false,
  },
  {
    id: "guide",
    nav: "Guide",
    title: "Counselling Guide",
    desc: "Every KEA step, explained simply.",
    icon: FaBookOpen,
    page: CounsellingGuide,
    live: false,
  },
];

export const LIVE_TOOLS = TOOLS.filter((t) => t.live);
