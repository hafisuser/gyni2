import { MotionConfig } from "framer-motion";
import ProjectsHeader from "@/components/projects/ProjectsHeader";
import ProjectCatalogue from "@/components/projects/ProjectCatalogue";

/** Catalogue des appels à projets, indépendant des programmes de collecte. */
export default function ProjectsPage() {
  return (
    <MotionConfig reducedMotion="user">
      <main
        className="w-full min-h-screen bg-white text-[#1B1A1B] overflow-hidden"
        style={{ fontFamily: "Inter, sans-serif" }}
      >
        <ProjectsHeader />

        <ProjectCatalogue />
      </main>
    </MotionConfig>
  );
}
