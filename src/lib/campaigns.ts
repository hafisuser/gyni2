/**
 * Programmes de collecte partagés entre la page /campagnes et la section
 * Campagnes du site public. Garder les données uniques ici évite les
 * divergences entre les deux affichages.
 *
 * Tous les champs textuels (name, role, quote, description, mentor, cta)
 * sont multilingues : { fr, en, de, es }. Le helper `campaignField`
 * renvoie la valeur selon la langue active.
 */

export type CampaignCategory =
  | 'environment'
  | 'education'
  | 'water'
  | 'health'
  | 'solidarity';

export type Lang = 'fr' | 'en' | 'de' | 'es';

/** Objet multilingue : 4 langues. */
export type Localized = { fr: string; en: string; de: string; es: string };

export interface Campaign {
  id: number;
  name: Localized;
  category: CampaignCategory;
  role: Localized;
  image: string;
  quote: Localized;
  description: Localized;
  raised: number;
  goal: number;
  supporters: number;
  daysLeft: number;
  date: Localized;
  mentor: Localized;
  cta: Localized;
  featured: boolean;
}

/** Campagnes mises en avant sur l’accueil, dans l’ordre éditorial choisi. */
export const HOME_CAMPAIGN_IDS = [5, 10, 9] as const;

/** Utilise les données du catalogue courant sans réintroduire de campagne supprimée. */
export function selectHomeCampaigns<T extends { item: Campaign }>(campaigns: T[]): T[] {
  return HOME_CAMPAIGN_IDS.flatMap((id) => {
    const campaign = campaigns.find(({ item }) => item.id === id);
    return campaign ? [campaign] : [];
  });
}

/** Retrouve une campagne du catalogue à partir de l’identifiant stable de sa carte. */
export function campaignForCard<T extends { item: Campaign }>(
  campaigns: T[], cardId: string,
): Campaign | undefined {
  return campaigns.find(({ item }) => `campaign-${item.id}` === cardId)?.item;
}

/** Renvoie la valeur localisée d'un champ selon la langue. */
export function campaignField(
  field: Localized,
  lang: Lang,
): string {
  return field[lang] ?? field.fr;
}

export const CAMPAIGNS: Campaign[] = [
  {
    id: 1,
    name: {
      fr: 'FORÊT VERT — REBOISEMENT',
      en: 'GREEN FOREST — REFORESTATION',
      de: 'GRÜNER WALD — WIEDERAUFFORSTUNG',
      es: 'BOSQUE VERDE — REFORESTACIÓN',
    },
    category: 'environment',
    role: {
      fr: 'Campagne de plantation',
      en: 'Planting campaign',
      de: 'Baumpflanzaktion',
      es: 'Campaña de plantación',
    },
    image:
      'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1200&q=80',
    quote: {
      fr: "REPLANTANT DES FORÊTS COMMUNAUTAIRES POUR RESTAURER LA BIODIVERSITÉ ET COMBATTRENT LE DÉRÉGLAGE CLIMATIQUE.",
      en: 'REPLANTING COMMUNITY FORESTS TO RESTORE BIODIVERSITY AND FIGHT CLIMATE CHANGE.',
      de: 'GEMEINSCHAFTSWÄLDER WIEDER HERSTELLEN, FÜR BIODIVERSITÄT UND KLIMAPROTECKTION.',
      es: 'REPLANTAR BOSQUES COMUNITARIOS PARA RESTAR BIODIVERSIDAD Y CUMPLIR CON EL CAMBIO CLIMÁTICO.',
    },
    description: {
      fr: "Replantons des forêts communautaires avec les populations locales : restauration de la biodiversité, création d'un patrimoine vert durable et éducation à l'écologie. Chaque arbre planté est suivi et garanti sur 3 ans.",
      en: 'Replanting community forests with local populations: restoring biodiversity, creating a sustainable green legacy and environmental education. Every tree planted is tracked and guaranteed for 3 years.',
      de: 'Gemeinschaftswälder mit der lokalen Bevölkerung wieder aufbauen: Wiederherstellung der Biodiversität, nachhaltiges grünes Erbe und Umweltbildung. Jeder gepflanzte Baum wird überwacht und 3 Jahre garantiert.',
      es: 'Replantar bosques comunitarios con las poblaciones locales: restaurar la biodiversidad, crear un legado verde sostenible y educación ecológica. Cada árbol plantado se sigue y se garantiza durante 3 años.',
    },
    raised: 42500,
    goal: 60000,
    supporters: 284,
    daysLeft: 21,
    date: {
      fr: '12 mars 2026',
      en: '12 March 2026',
      de: '12. März 2026',
      es: '12 de marzo de 2026',
    },
    mentor: {
      fr: 'Camille Laurent',
      en: 'Camille Laurent',
      de: 'Camille Laurent',
      es: 'Camille Laurent',
    },
    cta: {
      fr: 'Soutenir le programme',
      en: 'Support the program',
      de: 'Programm unterstützen',
      es: 'Apoyar el programa',
    },
    featured: false,
  },
  {
    id: 2,
    name: {
      fr: 'ÉCOLES DU SOLEIL',
      en: 'SUN SCHOOLS',
      de: 'SONNENSCHULEN',
      es: 'ESCUELAS DEL SOL',
    },
    category: 'education',
    role: {
      fr: 'Campagne de scolarisation',
      en: 'Schooling campaign',
      de: 'Schulbildungsaktion',
      es: 'Campaña de escolarización',
    },
    image:
      'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=1200&q=80',
    quote: {
      fr: "CONSTRUIRE ET ÉQUIPER DES ÉCOLES DANS LES RÉGIONS ISOLÉES POUR OFFRI UN ACCÈS ÉQUITABLE À L'ÉDUCATION.",
      en: 'BUILDING AND EQUIPPING SCHOOLS IN ISOLATED AREAS FOR EQUAL ACCESS TO EDUCATION.',
      de: 'SCHULEN IN AUSSERPFERN GEBIETEN BAUEN UND AUSSTATTEN FÜR GLEICHZEITIGE BILDUNGSBEDACHTUNG.',
      es: 'CONSTRUIR Y EQUIPAR ESCUELAS EN ZONAS AISLADAS PARA GARANTIR ACCESO IGUALITATIVO A LA EDUCACIÓN.',
    },
    description: {
      fr: "Construction et équipement d'écoles dans les zones isolées : salles de classe, matériel pédagogique et suivi des élèves. L'éducation est le premier levier de sortie de précarité pour les enfants.",
      en: 'Building and equipping schools in isolated areas: classrooms, educational materials and student follow-up. Education is the primary lever for children to escape poverty.',
      de: 'Schulen in abgelegenen Gebieten bauen und ausstatten: Klassenräume, Lehrmaterial und Schülerbetreuung. Bildung ist der wichtigste Hebel, um Kinder aus der Armut zu befreien.',
      es: 'Construcción y equipamiento de escuelas en zonas aisladas: aulas, material pedagógico y seguimiento del alumnado. La educación es el primer motor para salir de la precariedad infantil.',
    },
    raised: 28800,
    goal: 45000,
    supporters: 197,
    daysLeft: 34,
    date: {
      fr: '4 février 2026',
      en: '4 February 2026',
      de: '4. Februar 2026',
      es: '4 de febrero de 2026',
    },
    mentor: {
      fr: 'Kofi Mensah',
      en: 'Kofi Mensah',
      de: 'Kofi Mensah',
      es: 'Kofi Mensah',
    },
    cta: {
      fr: 'Soutenir le programme',
      en: 'Support the program',
      de: 'Programm unterstützen',
      es: 'Apoyar el programa',
    },
    featured: false,
  },
  {
    id: 3,
    name: {
      fr: 'EAU POTABLE VILLAGES',
      en: 'CLEAN WATER FOR VILLAGES',
      de: 'TWASSER FÜR DORFER',
      es: 'AGUA POTABLE PARA VILLAGES',
    },
    category: 'water',
    role: {
      fr: "Campagne d'accès à l'eau",
      en: 'Water access campaign',
      de: 'Wasserversorgungsaktion',
      es: 'Campaña de acceso al agua',
    },
    image:
      'https://images.unsplash.com/photo-1559827260-dc66d52bef19?auto=format&fit=crop&w=1200&q=80',
    quote: {
      fr: "INSTALLATION DE SYSTÈMES D'EAU POTABLE DANS LES VILLAGES ÉLOIGNÉS POUR ÉLIMINE RAUNE L'EAU INDÉSIRABLE.",
      en: 'INSTALLING CLEAN WATER SYSTEMS IN REMOTE VILLAGES TO ELIMINATE UNSAFE WATER.',
      de: 'EINLEITUNG VON TWASSERSYSTEMEN IN ABSTANDDORFER, UM UNGÜNSTIGES TWASSER ZU BESEITIGEN.',
      es: 'INSTALACIÓN DE SISTEMAS DE AGUA POTABLE EN ALDEAS REMOTAS PARA ELIMINAR AGUA INDESEADA.',
    },
    description: {
      fr: "Installation de points d'eau et de systèmes de filtration dans les villages éloignés : accès durable à une eau potable, santé publique et réduction des maladies liées à l'eau. Objectif : 20 000 personnes servies.",
      en: 'Installing water points and filtration systems in remote villages: sustainable access to clean water, public health and reduction of water-related diseases. Goal: 20,000 people served.',
      de: 'Einrichtung von Wasserstellen und Filteranlagen in abgelegenen Dörfern: nachhaltiger Zugang zu sauberem Wasser, Gesundheitsvorsorge und Rückgang wasserbedingter Krankheiten. Ziel: 20.000 Menschen versorgt.',
      es: 'Instalación de puntos de agua y sistemas de filtrado en aldeas remotas: acceso sostenible a agua potable, salud pública y reducción de enfermedades por agua. Objetivo: 20.000 personas atendidas.',
    },
    raised: 61000,
    goal: 60000,
    supporters: 412,
    daysLeft: 12,
    date: {
      fr: '20 janvier 2026',
      en: '20 January 2026',
      de: '20. Januar 2026',
      es: '20 de enero de 2026',
    },
    mentor: {
      fr: 'Amina Diop',
      en: 'Amina Diop',
      de: 'Amina Diop',
      es: 'Amina Diop',
    },
    cta: {
      fr: 'Soutenir le programme',
      en: 'Support the program',
      de: 'Programm unterstützen',
      es: 'Apoyar el programa',
    },
    featured: true,
  },
  {
    id: 4,
    name: {
      fr: 'CLINIQUES MOBILES',
      en: 'MOBILE CLINICS',
      de: 'MOBILE KLINIIKEN',
      es: 'CLÍNICAS MÓVILES',
    },
    category: 'health',
    role: {
      fr: 'Campagne de santé',
      en: 'Health campaign',
      de: 'Gesundheitsaktion',
      es: 'Campaña de salud',
    },
    image: '/images/campaigns/clinique-mobile.jpg',
    quote: {
      fr: "DÉPLACEMENT DE CLINIQUES MOBILES POUR AMENER DES SOINS DE SANTÉ GRATUITS AU CŒUR DES COMMUNAUTÉS.",
      en: 'DEPLOYING MOBILE CLINICS TO DELIVER FREE HEALTH CARE TO THE HEART OF COMMUNITIES.',
      de: 'EINWEISUNG MOBILER KLINIIKEN, FÜR KOSTENLOSEKRAUNKENPFLEGE MITEIL DER GEMEINSCHAFTEN.',
      es: 'IMPLANTACIÓN DE CLÍNICAS MÓVILES PARA APORTAR ATENCIÓN SANITARIA GRATUITA AL NÚCLEO DE LAS COMUNIDADES.',
    },
    description: {
      fr: 'Déploiement de cliniques mobiles pour apporter des soins de santé gratuits dans les communautés défavorisées : consultations, vaccinations et suivi médical. La santé est un droit fondamental, sans exception.',
      en: 'Deploying mobile clinics to bring free healthcare to underserved communities: consultations, vaccinations and medical follow-up. Health is a fundamental right, without exception.',
      de: 'Einweisung mobiler Kliniken für kostenlose Gesundheitsversorgung in benachteiligten Gemeinschaften: Beratungen, Impfungen und medizinische Nachsorge. Gesundheit ist ein Grundrecht, ohne Ausnahme.',
      es: 'Implantación de clínicas móviles para ofrecer atención sanitaria gratuita a comunidades desfavorecidas: consultas, vacunaciones y seguimiento médico. La salud es un derecho fundamental, sin excepciones.',
    },
    raised: 12400,
    goal: 50000,
    supporters: 88,
    daysLeft: 40,
    date: {
      fr: '15 avril 2026',
      en: '15 April 2026',
      de: '15. April 2026',
      es: '15 de abril de 2026',
    },
    mentor: {
      fr: 'David Okoye',
      en: 'David Okoye',
      de: 'David Okoye',
      es: 'David Okoye',
    },
    cta: {
      fr: 'Soutenir le programme',
      en: 'Support the program',
      de: 'Programm unterstützen',
      es: 'Apoyar el programa',
    },
    featured: false,
  },
  {
    id: 5,
    name: {
      fr: "CAGNOTTE D'URGENCE — QUINTO",
      en: 'EMERGENCY MEDICAL CAMPAIGN — QUINTO',
      de: 'MEDIZINISCHE NOTFALLKAMMER — QUINTO',
      es: 'CAMPAÑA MÉDICA DE URGENCIA — QUINTO',
    },
    category: 'health',
    role: {
      fr: "Collecte d'urgence médicale",
      en: 'Emergency medical collection',
      de: 'Medizinische Notfallsammlung',
      es: 'Colectiva médica de emergencia',
    },
    image: '/images/campaigns/quinto-medical.jpg',
    quote: {
      fr: 'URGENCE MÉDICALE — QUINTO',
      en: 'MEDICAL EMERGENCY — QUINTO',
      de: 'MEDIZINISCHER NOTFALL — QUINTO',
      es: 'URGENCIA MÉDICA — QUINTO',
    },
    description: {
      fr: "Quinto souffre de douleurs persistantes en Équateur et n'a plus les moyens de financer ses soins. L'association Amour Solidarité Mondial gère directement cette collecte en toute transparence pour couvrir ses examens, ses traitements et soulager son quotidien. Chaque geste compte.",
      en: 'Quinto suffers from persistent pain in Ecuador and can no longer afford his care. The Amour Solidarité Mondial association directly manages this collection with full transparency to cover his examinations, treatment and ease his daily life. Every gesture counts.',
      de: 'Quinto leidet in Ecuador an anhaltenden Schmerzen und kann sich die Behandlung nicht mehr leisten. Der Verein Amour Solidarité Mondial verwaltet diese Sammlung direkt und transparent, um Untersuchungen, Behandlung und Alltag zu abdecken. Jede Geste zählt.',
      es: 'Quinto sufre dolores persistentes en Ecuador y ya no puede costear su tratamiento. La asociación Amour Solidarité Mondial gestiona directamente esta colectiva con total transparencia para cubrir sus exámenes, tratamientos y aliviar su día a día. Cada gesto cuenta.',
    },
    raised: 8200,
    goal: 15000,
    supporters: 143,
    daysLeft: 18,
    date: {
      fr: '8 novembre 2026',
      en: '8 November 2026',
      de: '8. November 2026',
      es: '8 de noviembre de 2026',
    },
    mentor: {
      fr: 'Amour Solidarité Mondial',
      en: 'Amour Solidarité Mondial',
      de: 'Amour Solidarité Mondial',
      es: 'Amour Solidarité Mondial',
    },
    cta: {
      fr: 'Faire un don maintenant',
      en: 'Donate now',
      de: 'Jetzt spenden',
      es: 'Hacer una donación ahora',
    },
    featured: false,
  },
  {
    id: 6,
    name: {
      fr: 'URGENCE HIVER — FAMILLES EN DIFFICULTÉ',
      en: 'WINTER EMERGENCY — FAMILIES IN NEED',
      de: 'WINTERNOTFALL — FAMILIEN IN NOT',
      es: 'URGENCIA INVIERNO — FAMILIAS EN DIFICULTAD',
    },
    category: 'solidarity',
    role: {
      fr: 'Collecte générale',
      en: 'General collection',
      de: 'Allgemeine Sammlung',
      es: 'Colectiva general',
    },
    image: '/images/campaigns/hiver-familles.jpg',
    quote: {
      fr: 'SOLIDARITÉ HIVER — AIDE AUX FAMILLES',
      en: 'WINTER SOLIDARITY — HELP FOR FAMILIES',
      de: 'WINTERSOLIDARITÄT — HILFE FÜR FAMILIEN',
      es: 'SOLIDARIDAD INVIERNO — AYUDA A LAS FAMILIAS',
    },
    description: {
      fr: "L'hiver approche et des milliers de familles peinent à se nourrir et à se protéger du froid. Aujourd'hui, votre don permet à Amour Solidarité Mondial de fournir une aide alimentaire et des produits de première nécessité aux foyers en situation d'urgence.",
      en: 'Winter is approaching and thousands of families are struggling to feed themselves and protect themselves from the cold. Today, your donation allows Amour Solidarité Mondial to provide food aid and essential goods to households in emergency situations.',
      de: 'Der Winter naht und Tausende Familien haben Schwierigkeiten, sich zu ernähren und vor der Kälte zu schützen. Heute ermöglicht Ihre Spende Amour Solidarité Mondial, Nahrungsmittelhilfe und lebensnotwendige Güter an Haushalte in Notlage zu liefern.',
      es: 'El invierno se acerca y miles de familias luchan por alimentarse y protegerse del frío. Hoy, tu donación permite a Amour Solidarité Mondial proporcionar ayuda alimentaria y productos de primera necesidad a los hogares en situación de emergencia.',
    },
    raised: 34600,
    goal: 50000,
    supporters: 268,
    daysLeft: 25,
    date: {
      fr: '18 novembre 2026',
      en: '18 November 2026',
      de: '18. November 2026',
      es: '18 de noviembre de 2026',
    },
    mentor: {
      fr: 'Amour Solidarité Mondial',
      en: 'Amour Solidarité Mondial',
      de: 'Amour Solidarité Mondial',
      es: 'Amour Solidarité Mondial',
    },
    cta: {
      fr: 'Aider maintenant',
      en: 'Help now',
      de: 'Jetzt helfen',
      es: 'Ayudar ahora',
    },
    featured: false,
  },
  {
    id: 7,
    name: {
      fr: "FÊTES DE FIN D'ANNÉE — ORPHELINS",
      en: 'YEAR-END HOLIDAYS — ORPHANS',
      de: 'JAHRESENDE — WAISENKINDER',
      es: 'FIESTAS DE FIN DE AÑO — HUÉRFANOS',
    },
    category: 'solidarity',
    role: {
      fr: 'Collecte générale',
      en: 'General collection',
      de: 'Allgemeine Sammlung',
      es: 'Colectiva general',
    },
    image: '/images/campaigns/noel-orphelins.jpg',
    quote: {
      fr: 'NOËL SOLIDAIRE — ENFANTS & ORPHELINS',
      en: 'SOLIDARY CHRISTMAS — CHILDREN & ORPHANS',
      de: 'SOLIDARISCHES WEIHNACHTEN — KINDER & WAISENKINDER',
      es: 'NAVIDAD SOLIDARIA — NIÑOS & HUÉRFANOS',
    },
    description: {
      fr: "À l'approche des fêtes de fin d'année, mobilisons-nous pour les enfants privés de famille. Votre contribution offre des repas festifs, des vêtements et un soutien concret aux orphelins à travers le monde.",
      en: 'As the year-end holidays approach, let us mobilize for children without families. Your contribution provides festive meals, clothing and concrete support to orphans around the world.',
      de: 'Mit dem Jahresende ziehen die Feiertage näher — setzen wir uns für kinderlose Kinder ein. Ihre Zuwendung bietet festliche Mahlzeiten, Kleidung und konkrete Unterstützung für Waisenkinder weltweit.',
      es: 'A medida que se acercan las fiestas de fin de año, movilicémonos por los niños sin familia. Tu contribución ofrece comidas festivas, ropa y un apoyo concreto a los huérfanos de todo el mundo.',
    },
    raised: 19800,
    goal: 40000,
    supporters: 176,
    daysLeft: 30,
    date: {
      fr: '22 novembre 2026',
      en: '22 November 2026',
      de: '22. November 2026',
      es: '22 de noviembre de 2026',
    },
    mentor: {
      fr: 'Amour Solidarité Mondial',
      en: 'Amour Solidarité Mondial',
      de: 'Amour Solidarité Mondial',
      es: 'Amour Solidarité Mondial',
    },
    cta: {
      fr: 'Offrir un soutien',
      en: 'Offer support',
      de: 'Unterstützung bieten',
      es: 'Ofrecer apoyo',
    },
    featured: false,
  },
  {
    id: 8,
    name: {
      fr: "CAGNONTE D'URGENCE — FAMILLES",
      en: 'EMERGENCY FUND — FAMILIES',
      de: 'NOTFALLKAMMER — FAMILIEN',
      es: 'FONDO DE URGENCIA — FAMILIAS',
    },
    category: 'solidarity',
    role: {
      fr: "Collecte d'urgence",
      en: 'Emergency collection',
      de: 'Notfallsammlung',
      es: 'Colectiva de emergencia',
    },
    image:
      'https://images.unsplash.com/photo-1547683905-f686c993aae5?auto=format&fit=crop&w=1200&q=80',
    quote: {
      fr: "AIDE D'URGENCE — FAMILLES EN DIFFICULTÉ",
      en: 'EMERGENCY AID — FAMILIES IN NEED',
      de: 'NOTFALLHILFE — FAMILIEN IN NOT',
      es: 'AYUDA DE URGENCIA — FAMILIAS EN DIFICULTAD',
    },
    description: {
      fr: "Soutenir concrètement les familles en difficulté grâce à une aide financière d'urgence, des dons matériels et un accompagnement au quotidien.",
      en: 'Concretely supporting families in difficulty through emergency financial aid, material donations and daily support.',
      de: 'Konkrete Unterstützung für Familien in Not durch finanzielle Notfallhilfe, Sachspenden und tägliche Begleitung.',
      es: 'Apoyar de forma concreta a las familias en dificultad mediante ayuda financiera de emergencia, donaciones materiales y acompañamiento diario.',
    },
    raised: 45300,
    goal: 60000,
    supporters: 320,
    daysLeft: 15,
    date: {
      fr: '10 novembre 2026',
      en: '10 November 2026',
      de: '10. November 2026',
      es: '10 de noviembre de 2026',
    },
    mentor: {
      fr: 'Amour Solidarité Mondial',
      en: 'Amour Solidarité Mondial',
      de: 'Amour Solidarité Mondial',
      es: 'Amour Solidarité Mondial',
    },
    cta: {
      fr: 'Soutenir le programme',
      en: 'Support the program',
      de: 'Programm unterstützen',
      es: 'Apoyar el programa',
    },
    featured: false,
  },
  {
    id: 9,
    name: {
      fr: 'SOUTIEN MATÉRIEL ET ALIMENTAIRE',
      en: 'MATERIAL AND FOOD SUPPORT',
      de: 'MATERIELLE UND LEBENSMITTELUNTERSTÜTZUNG',
      es: 'APOYO MATERIAL Y ALIMENTARIO',
    },
    category: 'solidarity',
    role: {
      fr: 'Collecte générale',
      en: 'General collection',
      de: 'Allgemeine Sammlung',
      es: 'Colectiva general',
    },
    image:
      'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=1200&q=80',
    quote: {
      fr: 'SOLIDARITÉ MATÉRIELLE — COMMUNAUTÉS FRAGILES',
      en: 'MATERIAL SOLIDARITY — FRAGILE COMMUNITIES',
      de: 'MATERIELLE SOLIDARITÄT — SCHWERGEPRIFFTE GEMEINSCHAFTEN',
      es: 'SOLIDARIDAD MATERIAL — COMUNIDADES FRAGILES',
    },
    description: {
      fr: 'Apporter une aide matérielle et alimentaire aux communautés les plus fragiles, en France et à l’étranger, pour répondre aux besoins essentiels.',
      en: 'Providing material and food aid to the most fragile communities, in France and abroad, to meet essential needs.',
      de: 'Materielle und lebensmittelunterstützung für die schutzbedürftigsten Gemeinschaften, in Frankreich und im Ausland, zur Deckung der wesentlichen Bedürfnisse.',
      es: 'Aportar ayuda material y alimentaria a las comunidades más fragiles, en Francia y en el extranjero, para responder a las necesidades esenciales.',
    },
    raised: 218500,
    goal: 250000,
    supporters: 540,
    daysLeft: 20,
    date: {
      fr: '5 novembre 2026',
      en: '5 November 2026',
      de: '5. November 2026',
      es: '5 de noviembre de 2026',
    },
    mentor: {
      fr: 'Amour Solidarité Mondial',
      en: 'Amour Solidarité Mondial',
      de: 'Amour Solidarité Mondial',
      es: 'Amour Solidarité Mondial',
    },
    cta: {
      fr: 'Soutenir le programme',
      en: 'Support the program',
      de: 'Programm unterstützen',
      es: 'Apoyar el programa',
    },
    featured: false,
  },
  {
    id: 10,
    name: {
      fr: 'SOLIDARITÉ INTERNATIONALE',
      en: 'INTERNATIONAL SOLIDARITY',
      de: 'INTERNATIONALE SOLIDARITÄT',
      es: 'SOLIDARIDAD INTERNACIONAL',
    },
    category: 'solidarity',
    role: {
      fr: 'Collecte générale',
      en: 'General collection',
      de: 'Allgemeine Sammlung',
      es: 'Colectiva general',
    },
    image:
      'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=1200&q=80',
    quote: {
      fr: 'ACCOMPAGNEMENT — PERSONNES VULNÉRABLES',
      en: 'SUPPORT — VULNERABLE PEOPLE',
      de: 'BEGLEITUNG — SCHÜTZENSWÜRDIGE PERSONEN',
      es: 'ACOMPAÑAMIENTO — PERSONAS VULNERABLES',
    },
    description: {
      fr: 'Accompagner les personnes vulnérables dans nos zones d’intervention internationale par un soutien durable, des actions de solidarité et un appui concret.',
      en: 'Supporting vulnerable people in our international intervention areas through sustainable aid, solidarity actions and concrete assistance.',
      de: 'Unterstützung für schutzbedürftige Menschen in unseren internationalen Einsatzgebieten durch nachhaltige Hilfe, Solidaritätsaktionen und konkrete Unterstützung.',
      es: 'Acompañar a las personas vulnerables en nuestras zonas de intervención internacional mediante un apoyo sostenible, acciones de solidaridad y una ayuda concreta.',
    },
    raised: 218500,
    goal: 250000,
    supporters: 410,
    daysLeft: 28,
    date: {
      fr: '2 novembre 2026',
      en: '2 November 2026',
      de: '2. November 2026',
      es: '2 de noviembre de 2026',
    },
    mentor: {
      fr: 'Amour Solidarité Mondial',
      en: 'Amour Solidarité Mondial',
      de: 'Amour Solidarité Mondial',
      es: 'Amour Solidarité Mondial',
    },
    cta: {
      fr: 'Soutenir le programme',
      en: 'Support the program',
      de: 'Programm unterstützen',
      es: 'Apoyar el programa',
    },
    featured: false,
  },
];
