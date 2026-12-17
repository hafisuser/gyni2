import { useContent } from '@/components/content/contentContext';
import { ContentStatus } from '@/components/content/ContentProvider';
import { useCallback, useState } from 'react';
import { motion } from 'framer-motion';
import { Banknote, Layers3, Network, Trophy } from 'lucide-react';
import {
  ArrowIcon,
  DashedDivider,
} from '@/components/campaigns/PageDecorations';
import {
  formatProjectBudget,
  PROJECT_CATEGORIES,
  type ProjectCall,
  type ProjectCategory,
} from '@/lib/projects';
import ProjectDetailsDialog from './ProjectDetailsDialog';

const actionClass =
  "inline-flex items-center justify-center gap-3 rounded-[10px] bg-[#1B1A1B] px-5 py-3 font-['Bebas_Neue'] text-[20px] uppercase text-white transition-colors hover:bg-[#FC640F] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FC640F]";

export default function ProjectCatalogue() {
  const [category, setCategory] = useState<ProjectCategory | 'all'>('all');
  const [selection, setSelection] = useState<{
    project: ProjectCall;
    application: boolean;
  } | null>(null);
  const closeDetails = useCallback(() => setSelection(null), []);
  const openDetails = (project: ProjectCall, application = false) =>
    setSelection({ project, application });
  const { project_calls, loading, error } = useContent();
  const PROJECT_CALLS = project_calls.map((record) => record.item);
  const TOTAL_PROJECT_BUDGET = PROJECT_CALLS.reduce(
    (sum, p) => sum + p.budget,
    0,
  );
  const LATER_PROGRAMMES_BUDGET = PROJECT_CALLS.filter(
    (p) => p.id >= 4 && p.id <= 11,
  ).reduce((sum, p) => sum + p.budget, 0);
  const visible = PROJECT_CALLS.filter(
    (project) => category === 'all' || project.category === category,
  );
  const featured = PROJECT_CALLS[0];

  return (
    <div lang="fr">
      <ContentStatus />
      {!loading && !error && !PROJECT_CALLS.length && (
        <p role="status" className="p-8 text-center">
          Aucun appel à projets disponible pour le moment.
        </p>
      )}
      <section
        aria-labelledby="project-catalogue-heading"
        className="px-6 pb-12 pt-16 md:px-[48px] xl:px-[64px]"
      >
        <div className="mb-10 flex max-w-[900px] flex-col gap-4">
          <p className="text-sm font-medium uppercase tracking-widest text-[#FC640F]">
            Portail ASM · Appels à projets
          </p>
          <h2
            id="project-catalogue-heading"
            className="font-['Bebas_Neue'] text-[36px] uppercase leading-[110%] sm:text-[48px]"
          >
            Catalogue des appels à projets & programmes de financement
          </h2>
          <p className="max-w-[720px] text-base leading-relaxed text-[#1B1A1B]/70">
            Entreprises, PME, associations et consortiums : découvrez les
            programmes correspondant à vos initiatives et consultez leurs
            critères d’éligibilité.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[16px] bg-[#1B1A1B]/10 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: 'Appels à projets & programmes',
              value: `${PROJECT_CALLS.length}`,
              icon: Trophy,
            },
            {
              label: 'Enveloppe cumulée annoncée',
              value: formatProjectBudget(TOTAL_PROJECT_BUDGET),
              icon: Banknote,
            },
            {
              label: 'Domaines d’intervention',
              value: `${Object.keys(PROJECT_CATEGORIES).length}`,
              icon: Layers3,
            },
            {
              label: 'Dépôt des candidatures',
              value: 'Formulaire en 6 étapes',
              icon: Network,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="flex flex-col items-start gap-2 bg-white p-6"
            >
              <stat.icon
                aria-hidden="true"
                className="h-5 w-5 text-[#FC640F]"
              />
              <span className="font-['Bebas_Neue'] text-[32px] leading-tight">
                {stat.value}
              </span>
              <span className="text-xs uppercase tracking-wide text-[#1B1A1B]/60">
                {stat.label}
              </span>
            </div>
          ))}
        </div>
      </section>

      {featured && (
        <section
          aria-label="Appel à projets général"
          className="px-6 pb-12 md:px-[48px] xl:px-[64px]"
        >
          <motion.article
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.6 }}
            className="overflow-hidden rounded-[24px] bg-[#1B1A1B] text-white shadow-xl"
          >
            <div className="flex flex-col md:flex-row">
              <div className="w-full md:w-[46%]">
                <img
                  src={featured.image}
                  alt={featured.imageAlt}
                  loading="lazy"
                  width="960"
                  height="640"
                  className="aspect-[4/3] h-full w-full object-cover"
                />
              </div>
              <div className="flex w-full flex-col items-start justify-between gap-8 p-8 sm:p-10 md:w-[54%] md:p-12">
                <div className="space-y-5">
                  <span className="inline-flex items-center gap-2 rounded-lg bg-[#FC640F]/15 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-[#FC640F]">
                    <Trophy size={16} aria-hidden="true" />
                    Appel à projets général
                  </span>
                  <h3 className="font-['Bebas_Neue'] text-[32px] uppercase leading-[110%] sm:text-[40px]">
                    {featured.title}
                  </h3>
                  <p className="text-[15px] leading-relaxed text-white/70">
                    {featured.summary}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-white/60">
                    Enveloppe globale annoncée
                  </p>
                  <p className="mt-2 font-['Bebas_Neue'] text-[44px] leading-none text-[#FC640F]">
                    {formatProjectBudget(featured.budget)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-5">
                  <button
                    type="button"
                    onClick={() => openDetails(featured)}
                    className="inline-flex items-center gap-3 font-medium uppercase underline underline-offset-4 transition-colors hover:text-[#FC640F]"
                  >
                    Voir les détails <ArrowIcon size={22} />
                  </button>
                  <button
                    type="button"
                    onClick={() => openDetails(featured, true)}
                    className="rounded-[10px] bg-white px-5 py-3 font-['Bebas_Neue'] text-[20px] uppercase text-[#1B1A1B] transition-colors hover:bg-[#FC640F]"
                  >
                    Soumettre un dossier
                  </button>
                </div>
              </div>
            </div>
          </motion.article>
        </section>
      )}

      <section
        id="project-list"
        aria-labelledby="project-list-heading"
        className="scroll-mt-6 px-6 pb-12 md:px-[48px] xl:px-[64px]"
      >
        <div className="mb-6 flex flex-col items-start justify-between gap-6">
          <div>
            <h2
              id="project-list-heading"
              className="font-['Bebas_Neue'] text-[32px] uppercase leading-none"
            >
              Tous les appels à projets
            </h2>
            <p className="mt-2 text-sm text-[#1B1A1B]/60">
              Filtrer par domaine d’intervention
            </p>
          </div>
          <div
            role="group"
            aria-label="Filtrer les appels à projets"
            className="flex flex-wrap gap-2"
          >
            {(
              ['all', ...Object.keys(PROJECT_CATEGORIES)] as (
                ProjectCategory | 'all'
              )[]
            ).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={category === key}
                onClick={() => setCategory(key)}
                className={`rounded-full border px-4 py-2.5 font-['Bebas_Neue'] text-[18px] uppercase tracking-wide transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FC640F] ${category === key ? 'border-[#1B1A1B] bg-[#1B1A1B] text-white' : 'border-[#1B1A1B]/20 bg-white text-[#1B1A1B]/70 hover:border-[#FC640F]'}`}
              >
                {key === 'all' ? 'Tous' : PROJECT_CATEGORIES[key]}
              </button>
            ))}
          </div>
          <p role="status" className="text-sm text-[#1B1A1B]/60">
            {visible.length} programme{visible.length > 1 ? 's' : ''} affiché
            {visible.length > 1 ? 's' : ''}
          </p>
        </div>
        <DashedDivider />
        {visible.map((project) => (
          <motion.article
            key={project.id}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.1 }}
            transition={{ duration: 0.45 }}
            className="group/project"
          >
            <div className="flex flex-col items-start justify-between gap-6 py-6 lg:flex-row lg:items-center">
              <div className="flex w-full min-w-0 flex-col items-start gap-5 sm:flex-row lg:flex-1 lg:gap-8">
                <button
                  type="button"
                  onClick={() => openDetails(project)}
                  aria-label={`Voir les détails du programme n° ${project.id} : ${project.title}`}
                  className="h-[180px] w-full shrink-0 overflow-hidden rounded-[12px] bg-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FC640F] sm:h-[150px] sm:w-[150px]"
                >
                  <img
                    src={project.image}
                    alt={project.imageAlt}
                    loading="lazy"
                    width="300"
                    height="300"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover/project:scale-105"
                  />
                </button>
                <div className="flex min-w-0 flex-col items-start gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[#FC640F]/10 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#FC640F]">
                      {PROJECT_CATEGORIES[project.category]}
                    </span>
                    <span className="text-xs text-[#1B1A1B]/50">
                      Programme n° {project.id.toString().padStart(2, '0')}
                    </span>
                  </div>
                  <h3 className="font-['Bebas_Neue'] text-[26px] uppercase leading-[120%] tracking-[-0.6px] sm:text-[30px]">
                    {project.title}
                  </h3>
                  <p className="line-clamp-2 max-w-[650px] text-sm leading-relaxed text-[#1B1A1B]/65">
                    {project.summary}
                  </p>
                  <div className="mt-2">
                    <p className="text-[11px] uppercase tracking-wide text-[#1B1A1B]/50">
                      Enveloppe globale annoncée
                    </p>
                    <p className="font-['Bebas_Neue'] text-[30px] leading-tight">
                      {formatProjectBudget(project.budget)}
                    </p>
                  </div>
                  {project.fundingRange && (
                    <p className="text-xs leading-relaxed text-[#1B1A1B]/65">
                      À titre indicatif :{' '}
                      {formatProjectBudget(project.fundingRange.min)} à{' '}
                      {formatProjectBudget(project.fundingRange.max)} par{' '}
                      {project.fundingRange.unit}.
                    </p>
                  )}
                </div>
              </div>
              <div className="flex w-full shrink-0 flex-col items-start gap-4 sm:w-auto lg:items-end">
                <button
                  type="button"
                  onClick={() => openDetails(project)}
                  aria-label={`Voir les détails du programme n° ${project.id}`}
                  className="inline-flex items-center gap-3 text-[16px] font-medium uppercase underline underline-offset-4 transition-colors hover:text-[#FC640F]"
                >
                  Voir les détails <ArrowIcon size={24} />
                </button>
                <button
                  type="button"
                  onClick={() => openDetails(project, true)}
                  aria-label={`Soumettre un dossier pour le programme n° ${project.id}`}
                  className={actionClass}
                >
                  Soumettre un dossier <ArrowIcon size={20} />
                </button>
              </div>
            </div>
            <DashedDivider />
          </motion.article>
        ))}
      </section>

      <section
        aria-labelledby="project-summary-heading"
        className="px-6 pb-16 md:px-[48px] xl:px-[64px]"
      >
        <h2
          id="project-summary-heading"
          className="mb-6 font-['Bebas_Neue'] text-[32px] uppercase"
        >
          Récapitulatif des enveloppes annoncées
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-[#1B1A1B]/10">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">
              Budgets des appels à projets et programmes de financement ASM
            </caption>
            <thead className="bg-[#1B1A1B] text-white">
              <tr>
                <th scope="col" className="px-4 py-4">
                  Programme
                </th>
                <th scope="col" className="px-4 py-4 text-right">
                  Enveloppe globale
                </th>
              </tr>
            </thead>
            <tbody>
              {PROJECT_CALLS.map((project) => (
                <tr key={project.id} className="border-b border-[#1B1A1B]/10">
                  <th scope="row" className="px-4 py-4 font-normal">
                    <button
                      type="button"
                      onClick={() => openDetails(project)}
                      className="text-left underline-offset-4 hover:text-[#FC640F] hover:underline"
                    >
                      {project.id}. {project.title}
                    </button>
                  </th>
                  <td className="whitespace-nowrap px-4 py-4 text-right font-medium">
                    {formatProjectBudget(project.budget)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#F6F6F6]">
                <th scope="row" className="px-4 py-4 font-medium">
                  Sous-total des programmes n° 4 à 11
                </th>
                <td className="whitespace-nowrap px-4 py-4 text-right font-semibold">
                  {formatProjectBudget(LATER_PROGRAMMES_BUDGET)}
                </td>
              </tr>
              <tr className="bg-[#1B1A1B] text-white">
                <th scope="row" className="px-4 py-5">
                  Enveloppe cumulée des {PROJECT_CALLS.length} programmes
                </th>
                <td className="whitespace-nowrap px-4 py-5 text-right font-semibold text-[#FC640F]">
                  {formatProjectBudget(TOTAL_PROJECT_BUDGET)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="mt-10 rounded-[24px] bg-[#1B1A1B] p-8 text-white sm:p-12">
          <h3 className="font-['Bebas_Neue'] text-[30px] uppercase">
            Comprendre les financements
          </h3>
          <ul className="mt-5 list-disc space-y-3 pl-5 text-sm leading-relaxed text-white/75 marker:text-[#FC640F]">
            <li>
              Financements sectoriels : agro-industrie, numérique, logistique et
              santé.
            </li>
            <li>
              Financements d’infrastructures : eau, énergie, équipements
              hospitaliers et campus de formation.
            </li>
            <li>
              Financements stratégiques de grande envergure : projets
              agro-industriels et consortiums multi-acteurs.
            </li>
          </ul>
          <p className="mt-6 border-l-2 border-[#FC640F] pl-4 text-sm leading-relaxed text-white/80">
            Il faut distinguer les enveloppes globales annoncées des
            financements effectivement disponibles et attribuables. Les
            plafonds, les conditions d’éligibilité et les modalités de versement
            devront être confirmés dans les règlements officiels.
          </p>
          <p className="mt-5 text-sm text-white/60">
            Le formulaire commun de candidature est disponible en six étapes
            après inscription ou connexion. Mode démonstration : les dossiers et
            pièces jointes sont enregistrés uniquement dans votre navigateur,
            sans transmission à ASM.
          </p>
        </div>
        <p className="mt-6 text-xs text-[#1B1A1B]/50">
          Les visuels sont des illustrations non contractuelles et ne
          représentent pas des réalisations financées.
        </p>
      </section>
      {selection && (
        <ProjectDetailsDialog
          key={selection.project.id}
          project={selection.project}
          showApplicationForm={selection.application}
          onClose={closeDetails}
        />
      )}
    </div>
  );
}
