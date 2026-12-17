import { useEffect, useRef, useState } from "react";
import ProjectApplicationWizard from "./ProjectApplicationWizard";
import { X } from "lucide-react";
import { ArrowIcon } from "@/components/campaigns/PageDecorations";
import {
  formatProjectBudget,
  PROJECT_CATEGORIES,
  type ProjectCall,
} from "@/lib/projects";

function DetailsList({
  title,
  intro,
  items,
}: {
  title: string;
  intro?: string;
  items: string[];
}) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="font-['Bebas_Neue'] text-[24px] uppercase">{title}</h3>
      {intro && (
        <p className="text-sm leading-relaxed text-[#1B1A1B]/75">{intro}</p>
      )}
      <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#1B1A1B]/75 marker:text-[#FC640F]">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

/** Dialogue natif : focus piégé, arrière-plan inerte, Échap et retour du focus. */
export default function ProjectDetailsDialog({
  project,
  showApplicationForm,
  onClose,
}: {
  project: ProjectCall;
  showApplicationForm: boolean;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [applicationVisible, setApplicationVisible] =
    useState(showApplicationForm);
  const [applicationDirty, setApplicationDirty] = useState(false);
  const [applicationBusy, setApplicationBusy] = useState(false);
  const canLeave = () =>
    !applicationBusy &&
    (!applicationDirty ||
      window.confirm(
        "Quitter la candidature ? Les réponses non enregistrées et les pièces jointes sélectionnées seront perdues.",
      ));
  const requestClose = () => {
    if (canLeave()) onClose();
  };
  const backToDetails = () => {
    if (canLeave()) {
      setApplicationDirty(false);
      setApplicationVisible(false);
    }
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    dialog?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog?.close();
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog) dialog.scrollTop = 0;
    const heading = dialog?.querySelector<HTMLElement>(
      applicationVisible
        ? "#project-application-title"
        : "#project-detail-title",
    );
    heading?.setAttribute("tabindex", "-1");
    heading?.focus();
  }, [applicationVisible]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={
        applicationVisible
          ? "project-application-title"
          : "project-detail-title"
      }
      lang="fr"
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-[700px] overflow-y-auto rounded-[24px] bg-white p-0 text-[#1B1A1B] shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm"
      style={{ fontFamily: "Inter, sans-serif" }}
    >
      <button
        disabled={applicationBusy}
        type="button"
        onClick={requestClose}
        aria-label={
          applicationVisible ? "Fermer la candidature" : "Fermer les détails"
        }
        className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-[#1B1A1B] text-white shadow-lg transition-colors hover:bg-[#FC640F] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FC640F]"
      >
        <X size={20} />
      </button>
      {applicationVisible ? (
        <ProjectApplicationWizard
          project={project}
          onDirtyChange={setApplicationDirty}
          onBusyChange={setApplicationBusy}
          onBack={backToDetails}
        />
      ) : (
        <div>
          <div className="relative aspect-[16/8] w-full bg-[#1B1A1B]">
            <img
              src={project.image}
              alt={project.imageAlt}
              className="h-full w-full object-cover"
            />
            <span className="absolute left-4 top-4 rounded-lg bg-[#1B1A1B]/80 px-3 py-1.5 text-xs font-semibold text-white">
              N° {project.id} · {PROJECT_CATEGORIES[project.category]}
            </span>
          </div>

          <div className="flex flex-col gap-7 p-6 sm:p-8">
            <h2
              id="project-detail-title"
              className="font-['Bebas_Neue'] text-[32px] uppercase leading-[110%] sm:text-[36px]"
            >
              {project.title}
            </h2>
            <div className="rounded-2xl bg-[#1B1A1B] p-5 text-white">
              <p className="text-xs uppercase tracking-wide text-white/60">
                Enveloppe globale annoncée
              </p>
              <p className="mt-2 font-['Bebas_Neue'] text-[36px] leading-none text-[#FC640F]">
                {formatProjectBudget(project.budget)}
              </p>
              {project.fundingRange && (
                <p className="mt-3 text-sm">
                  Financement indicatif par {project.fundingRange.unit} :{" "}
                  {formatProjectBudget(project.fundingRange.min)} à{" "}
                  {formatProjectBudget(project.fundingRange.max)}.
                </p>
              )}
              {project.impactDuration && (
                <p className="mt-2 text-sm text-white/75">
                  Mesure d’impact : {project.impactDuration}.
                </p>
              )}
            </div>
            <p className="text-[15px] leading-relaxed text-[#1B1A1B]/85">
              {project.summary}
            </p>
            <DetailsList
              title="1. Qui peut candidater ?"
              intro={project.applicantIntro}
              items={project.applicants}
            />
            <DetailsList
              title="2. Quels projets sont concernés ?"
              intro={project.projectIntro}
              items={project.eligibleProjects}
            />
            <DetailsList
              title="3. Conditions principales"
              intro="Les projets présentés doivent :"
              items={project.conditions}
            />
            <section className="space-y-3">
              <h3 className="font-['Bebas_Neue'] text-[24px] uppercase">
                4. Enveloppe financière
              </h3>
              <p className="text-sm leading-relaxed text-[#1B1A1B]/75">
                {project.funding}
              </p>
            </section>
            {project.conclusion && (
              <section className="space-y-3">
                <h3 className="font-['Bebas_Neue'] text-[24px] uppercase">
                  En conclusion
                </h3>
                <p className="text-sm leading-relaxed text-[#1B1A1B]/75">
                  {project.conclusion}
                </p>
              </section>
            )}
            <p className="border-l-2 border-[#FC640F] pl-4 text-xs leading-relaxed text-[#1B1A1B]/60">
              Les enveloppes annoncées sont distinctes des financements
              effectivement disponibles et attribuables. Les plafonds, les
              conditions d’éligibilité et les modalités de versement devront
              être confirmés dans les règlements officiels.
            </p>
            <button
              type="button"
              onClick={() => setApplicationVisible(true)}
              className="inline-flex w-full items-center justify-center gap-3 rounded-[14px] bg-[#1B1A1B] px-5 py-4 font-['Bebas_Neue'] text-[22px] uppercase text-white transition-colors hover:bg-[#FC640F] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FC640F]"
            >
              Soumettre un dossier <ArrowIcon size={20} />
            </button>
            <p className="text-xs text-[#1B1A1B]/45">
              Visuel d’illustration, non contractuel.
            </p>
          </div>
        </div>
      )}
    </dialog>
  );
}
