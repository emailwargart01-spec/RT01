import Hero from "../components/Hero";
import InfoSection from "../components/InfoSection";
import ProjectsSection from "../components/ProjectsSection";

/** The one single page: Home (hero) + Projects + Info, all merged. */
export default function HomePage() {
  return (
    <>
      <Hero />
      <ProjectsSection />
      <InfoSection />
    </>
  );
}
