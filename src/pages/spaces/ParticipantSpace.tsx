import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BriefcaseBusiness, FileText, Bell, Mail } from 'lucide-react';
import MyProjectApplications from '@/components/projects/MyProjectApplications';
import ProjectDetailsDialog from '@/components/projects/ProjectDetailsDialog';
import ProfilePhotoEditor from '@/components/member/ProfilePhotoEditor';
import MemberMessaging from '@/components/member/MemberMessaging';
import MemberNotifications from '@/components/member/MemberNotifications';
import MemberDonations from '@/components/member/MemberDonations';
import { useMemberWorkspace } from '@/components/member/memberContext';
import { useContent } from '@/components/content/contentContext';
import { useLanguage } from '@/i18n/LanguageContext';
import { useAuth } from '@/auth/AuthContext';
import { unreadNotifications } from '@/lib/memberWorkspace';
import type { ProjectApplication } from '@/lib/projectApplications';
import type { ProjectCall } from '@/lib/projects';
import { applicationPreviewPath } from '@/lib/projectApplicationPreview';
import {
  DashboardContent,
  StatCard,
  Card,
  HeroBanner,
  ProfileCard,
} from './spaceUi';

export default function ParticipantSpace() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { avatar, notifications, messages, error, refresh } =
    useMemberWorkspace();
  const { project_calls } = useContent();
  const [applications, setApplications] = useState<ProjectApplication[] | null>(
    null,
  );
  const [applicationsError, setApplicationsError] = useState('');
  const [selectedProject, setSelectedProject] = useState<ProjectCall | null>(
    null,
  );
  const grouped = new Map<number, ProjectApplication[]>();
  for (const application of applications ?? []) {
    const records = grouped.get(application.programId) ?? [];
    records.push(application);
    grouped.set(application.programId, records);
  }
  const unread = unreadNotifications(notifications);
  return (
    <DashboardContent
      hero={
        <HeroBanner
          title={t('participant.welcome', { name: user?.name ?? '' })}
          description="Retrouvez vos projets, vos candidatures et vos échanges avec l’administration."
          action={{ label: t('projects.title'), href: '/projets' }}
        />
      }
      profile={
        <ProfileCard
          name={user?.name ?? ''}
          role={user?.role ?? ''}
          spaceLabel={t('space.participant.label')}
          avatar={avatar}
          stats={[
            {
              value: applications ? String(grouped.size) : '—',
              label: 'Projets souscrits',
            },
            { value: String(unread), label: 'Notifications non lues' },
          ]}
        >
          <ProfilePhotoEditor />
        </ProfileCard>
      }
      aside={<MemberNotifications />}
    >
      <MemberDonations />
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {error}{' '}
          <button
            type="button"
            className="font-semibold underline"
            onClick={() => void refresh()}
          >
            Réessayer
          </button>
        </p>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        <StatCard
          icon={BriefcaseBusiness}
          label="Projets souscrits"
          value={applications ? String(grouped.size) : '—'}
          delta="Appels liés à vos dossiers"
        />
        <StatCard
          icon={FileText}
          label="Mes candidatures"
          value={applications ? String(applications.length) : '—'}
          delta="Dossiers enregistrés localement"
        />
        <StatCard
          icon={Mail}
          label="Messages"
          value={String(messages.length)}
          delta="Échanges avec l’administration"
        />
        <StatCard
          icon={Bell}
          label="Notifications non lues"
          value={String(unread)}
          delta="Réponses de l’admin"
        />
      </div>
      <nav aria-label="Actions participant" className="flex flex-wrap gap-3">
        {[
          ['#my-campaigns', 'Consulter mes projets'],
          ['#mes-candidatures', 'Voir mes candidatures'],
          ['#member-messages', 'Écrire à l’admin'],
          ['#member-notifications', 'Voir mes notifications'],
        ].map(([href, label]) => (
          <a
            key={href}
            href={href}
            className="rounded-xl border border-green-200 bg-white px-4 py-2.5 text-sm font-semibold text-[var(--space-primary)] hover:bg-[var(--space-soft)]"
          >
            {label}
          </a>
        ))}
      </nav>
      <Card
        id="my-campaigns"
        title="Mes projets souscrits"
        subtitle="Les appels à projets auxquels sont rattachés vos dossiers enregistrés."
      >
        <p className="mb-4 text-xs leading-relaxed text-slate-500">
          Une souscription désigne ici un dossier enregistré dans votre
          navigateur, pas une sélection ni une acceptation par ASM. L’envoi
          manuel et sa réception ne sont pas vérifiés par le site.
        </p>
        {applicationsError ? (
          <p role="alert" className="text-sm text-red-700">
            {applicationsError}
          </p>
        ) : applications === null ? (
          <p role="status" className="text-sm text-slate-500">
            Chargement de vos projets…
          </p>
        ) : !grouped.size ? (
          <div className="py-5 text-sm text-slate-500">
            <p>Vous n’avez pas encore de projet lié à une candidature.</p>
            <Link
              to="/projets"
              className="mt-3 inline-block font-semibold text-[var(--space-primary)] underline"
            >
              Découvrir les appels à projets
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {[...grouped.entries()].map(([programId, records]) => {
              const current = project_calls.find(
                ({ item }) => item.id === programId,
              )?.item;
              return (
                <li key={programId} className="flex flex-col gap-3 py-4">
                  <div>
                    <h3 className="break-words text-sm font-bold text-slate-900">
                      {current?.title ?? records[0].programTitle}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {records.length} dossier{records.length > 1 ? 's' : ''}{' '}
                      enregistré{records.length > 1 ? 's' : ''} sur cet appareil
                      {!current
                        ? ' · Appel non disponible dans le catalogue actuel'
                        : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {current && (
                      <button
                        type="button"
                        onClick={() => setSelectedProject(current)}
                        className="rounded-lg bg-[var(--space-soft)] px-3 py-2 text-xs font-semibold text-[var(--space-primary)]"
                      >
                        Consulter l’appel à projets
                      </button>
                    )}
                    <Link
                      to={applicationPreviewPath(records[0].id)}
                      className="rounded-lg bg-[var(--space-primary)] px-3 py-2 text-xs font-semibold text-white"
                    >
                      Voir mon dossier
                      {records.length > 1 ? ' le plus récent' : ''}
                    </Link>
                    {records.length > 1 && (
                      <a
                        href="#mes-candidatures"
                        className="px-3 py-2 text-xs font-semibold text-[var(--space-primary)] underline"
                      >
                        Tous mes dossiers
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <MyProjectApplications
        onApplicationsChange={setApplications}
        onApplicationsError={setApplicationsError}
      />
      <MemberMessaging />
      {selectedProject && (
        <ProjectDetailsDialog
          project={selectedProject}
          showApplicationForm={false}
          onClose={() => setSelectedProject(null)}
        />
      )}
    </DashboardContent>
  );
}
