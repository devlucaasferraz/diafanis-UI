import { PageHeader } from "@/features/ui/page-header";
import { IoTimerOutline } from "react-icons/io5";
import DeadlineCalculator from "./DeadlineCalculator";
import "./deadlines.css";

export function DeadlinesContainer() {
  return (
    <section
      className="feature-page deadlines-page"
      aria-labelledby="deadlines-title"
    >
      <PageHeader
        title="Calculadora de prazos"
        titleId="deadlines-title"
        icon={IoTimerOutline}
      />
      <DeadlineCalculator />
    </section>
  );
}
export default DeadlinesContainer;
