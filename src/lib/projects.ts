/** Catalogue fourni par ASM. Les enveloppes annoncées ne constituent pas des fonds attribués. */
export type ProjectCategory =
  | "solidarity"
  | "health"
  | "energy"
  | "food"
  | "digital"
  | "logistics"
  | "strategic";

export interface ProjectCall {
  id: number;
  title: string;
  category: ProjectCategory;
  budget: number;
  image: string;
  imageAlt: string;
  summary: string;
  applicantIntro?: string;
  applicants: string[];
  projectIntro?: string;
  eligibleProjects: string[];
  conditions: string[];
  funding: string;
  fundingRange?: {
    min: number;
    max: number;
    unit: "projet" | "projet ou consortium" | "consortium";
  };
  impactDuration?: string;
  conclusion?: string;
}

export const PROJECT_CATEGORIES: Record<ProjectCategory, string> = {
  solidarity: "Solidarité",
  health: "Santé & autonomie",
  energy: "Eau & énergie",
  food: "Agro-industrie & alimentation",
  digital: "Numérique & formation",
  logistics: "Logistique & mobilité",
  strategic: "Alliances & innovation",
};

export const PROJECT_CALLS: ProjectCall[] = [
  {
    id: 1,
    title: "Appel à Projets Général — Solidarité & Impact Territorial",
    category: "solidarity",
    budget: 600_000,
    image: "/images/projects/solidarite.jpg",
    imageAlt:
      "Illustration de bénévoles participant à la rénovation d’un centre communautaire.",
    summary:
      "Cet appel à projets vise à soutenir financièrement des initiatives ayant un impact positif sur la société et le développement des territoires.",
    applicants: [
      "Les entreprises engagées dans des actions à impact positif.",
      "Les associations et structures sociales.",
      "Les acteurs de l’économie sociale et solidaire.",
      "Les porteurs de projets structurants.",
    ],
    projectIntro:
      "Les projets doivent contribuer à améliorer les conditions de vie des populations ou à favoriser le développement local. Ils peuvent notamment concerner :",
    eligibleProjects: [
      "La solidarité et l’entraide sociale.",
      "L’insertion professionnelle et la lutte contre la précarité.",
      "Le développement économique local.",
      "L’éducation et la formation.",
      "Les initiatives sociales et communautaires.",
      "Les projets de développement territorial.",
    ],
    conditions: [
      "Démontrer un impact humain, social ou territorial significatif.",
      "Présenter des objectifs clairs et réalisables.",
      "Respecter les règles de transparence financière.",
      "Justifier les dépenses et l’utilisation des fonds conformément au cadre fixé par l’association.",
    ],
    funding:
      "Le budget global disponible pour cet appel à projets est de 600 000 €. Le montant attribué à chaque bénéficiaire n’est pas précisé dans le descriptif fourni.",
  },
  {
    id: 2,
    title: "Santé, Autonomie & Équipements Médicaux / d’Assistance",
    category: "health",
    budget: 750_000,
    image: "/images/projects/autonomie.jpg",
    imageAlt:
      "Illustration d’un professionnel de santé réglant un fauteuil roulant dans un centre de rééducation.",
    summary:
      "Cet appel à projets vise à soutenir les entreprises spécialisées dans le matériel médical, les équipements d’assistance et les technologies de santé, afin d’améliorer l’accès aux soins et les conditions de vie des personnes vulnérables.",
    applicants: [
      "Les fabricants d’équipements médicaux.",
      "Les distributeurs de matériel médical et paramédical.",
      "Les entreprises spécialisées dans les technologies de santé.",
      "Les fournisseurs d’équipements d’assistance et de mobilité.",
    ],
    projectIntro:
      "Les initiatives doivent porter sur la fourniture, la logistique ou le déploiement d’équipements destinés à améliorer l’autonomie et la prise en charge des personnes. Exemples de projets :",
    eligibleProjects: [
      "Fourniture de fauteuils roulants et d’équipements de mobilité.",
      "Équipements pour personnes âgées ou à mobilité réduite.",
      "Matériel de repos et de soins assistés.",
      "Équipements médicaux pour établissements spécialisés.",
      "Solutions d’assistance destinées aux populations vulnérables.",
      "Approvisionnement en matériel médical dans les zones isolées ou mal desservies.",
    ],
    conditions: [
      "Répondre à des besoins réels en matière de santé et d’autonomie.",
      "Garantir la qualité et la conformité des équipements proposés.",
      "Présenter un dispositif logistique fiable.",
      "Démontrer leur capacité à assurer la fourniture et le déploiement du matériel.",
    ],
    funding:
      "Le budget global prévu pour cet appel à projets est de 750 000 €. La répartition entre les différents bénéficiaires reste à la discrétion de l’organisation.",
  },
  {
    id: 3,
    title: "Transition Énergétique, Eau & Infrastructures Durables",
    category: "energy",
    budget: 800_000,
    image: "/images/projects/transition.jpg",
    imageAlt:
      "Illustration d’un technicien inspectant les panneaux solaires d’une école rurale.",
    summary:
      "Cet appel à projets vise à soutenir les PME spécialisées dans les énergies renouvelables, l’efficacité énergétique, le traitement de l’eau et les infrastructures locales durables. L’objectif est de financer le déploiement de solutions autonomes permettant de réduire durablement les charges d’exploitation des centres d’accueil, des établissements scolaires et des communautés.",
    applicants: [
      "Les PME spécialisées dans l’énergie solaire.",
      "Les entreprises intervenant dans l’efficacité énergétique.",
      "Les sociétés spécialisées dans le traitement et la distribution de l’eau.",
      "Les entreprises de génie civil léger.",
      "Les prestataires proposant des solutions techniques autonomes et durables.",
    ],
    projectIntro:
      "Les projets doivent contribuer à améliorer l’autonomie énergétique, l’accès à l’eau et les infrastructures de proximité. Exemples de projets éligibles :",
    eligibleProjects: [
      "Installation de panneaux solaires pour alimenter des écoles et des centres d’accueil.",
      "Mise en place de systèmes autonomes de production d’électricité.",
      "Installation de dispositifs de pompage et de distribution d’eau potable.",
      "Construction de petits systèmes de traitement et d’assainissement de l’eau.",
      "Modernisation des installations énergétiques afin de réduire les factures d’électricité.",
      "Réalisation de petites infrastructures communautaires.",
      "Déploiement de solutions permettant de réduire les coûts de fonctionnement des établissements sociaux et éducatifs.",
    ],
    conditions: [
      "Être techniquement réalisables et financièrement viables.",
      "Proposer des solutions durables et adaptées aux besoins locaux.",
      "Démontrer leur capacité à réduire les charges d’exploitation.",
      "Présenter un impact positif sur les communautés bénéficiaires.",
      "Garantir la qualité des équipements et la pérennité des installations.",
      "Fournir un budget prévisionnel détaillé et justifié.",
    ],
    funding:
      "Le budget global consacré à cet appel à projets est de 800 000 €. La répartition des financements entre les différents projets dépendra de leur pertinence, de leur faisabilité et de leur impact attendu. Les montants individuels ne sont pas encore précisés.",
    conclusion:
      "Cet appel à projets représente une opportunité de financement pour les PME qui développent des solutions concrètes dans les domaines du solaire, de l’efficacité énergétique, de l’accès à l’eau et des infrastructures durables. Il vise particulièrement les initiatives permettant aux écoles, aux centres d’accueil et aux communautés de devenir plus autonomes, tout en réduisant leurs dépenses énergétiques et leurs coûts de fonctionnement.",
  },
  {
    id: 4,
    title: "Agro-Industrie, Chaîne du Froid & Sécurité Alimentaire",
    category: "food",
    budget: 1_000_000,
    image: "/images/projects/agro-industrie.jpg",
    imageAlt:
      "Illustration de produits agricoles conservés dans une chambre froide de coopérative.",
    summary:
      "Cet appel à projets vise à soutenir les entreprises intervenant dans la production, la transformation, la conservation et la distribution des produits alimentaires.",
    applicants: [
      "Les entreprises agroalimentaires.",
      "Les fournisseurs d’équipements agricoles.",
      "Les entreprises de transformation des produits agricoles.",
      "Les spécialistes de la conservation et de la chaîne du froid.",
      "Les acteurs de la distribution alimentaire.",
    ],
    eligibleProjects: [
      "Réduction des pertes agricoles après récolte.",
      "Installation d’équipements de stockage et de conservation.",
      "Développement de circuits courts de distribution.",
      "Création d’unités de transformation locale.",
      "Amélioration des systèmes de conservation frigorifique.",
      "Approvisionnement de cantines scolaires et de programmes d’aide alimentaire.",
    ],
    conditions: [
      "Améliorer la conservation des produits alimentaires.",
      "Réduire les pertes et le gaspillage.",
      "Renforcer les circuits d’approvisionnement locaux.",
      "Garantir une meilleure disponibilité des denrées alimentaires.",
      "Présenter un modèle économique viable.",
    ],
    funding:
      "Budget global annoncé : 1 000 000 €. Le montant individuel attribuable à chaque projet reste à préciser.",
    conclusion:
      "Ce programme représente une opportunité pour les entreprises agricoles et agroalimentaires souhaitant moderniser leurs équipements, développer leurs capacités de transformation et contribuer à la sécurité alimentaire.",
  },
  {
    id: 5,
    title: "Numérique Utile, Éducation & Insertion Professionnelle",
    category: "digital",
    budget: 1_200_000,
    image: "/images/projects/numerique.jpg",
    imageAlt:
      "Illustration d’adultes apprenant les compétences numériques dans une salle de formation.",
    summary:
      "Cet appel à projets a pour objectif de favoriser l’accès aux outils numériques, de renforcer les compétences professionnelles et de faciliter l’insertion des jeunes et des personnes en reconversion.",
    applicants: [
      "Les entreprises technologiques.",
      "Les éditeurs de logiciels et de solutions éducatives.",
      "Les organismes de formation professionnelle.",
      "Les centres de services numériques.",
      "Les structures spécialisées dans l’accompagnement vers l’emploi.",
    ],
    eligibleProjects: [
      "Équipement informatique des établissements scolaires.",
      "Création de centres de formation numérique.",
      "Développement de plateformes éducatives.",
      "Formation aux métiers du numérique.",
      "Programmes de reconversion professionnelle.",
      "Initiatives favorisant l’accès des jeunes à l’emploi.",
      "Développement des compétences techniques et professionnelles.",
    ],
    conditions: [
      "Répondre à des besoins réels de formation.",
      "Favoriser l’accès aux compétences qualifiantes.",
      "Présenter des perspectives concrètes d’insertion professionnelle.",
      "Disposer d’un programme pédagogique cohérent.",
      "Démontrer leur impact sur l’employabilité des bénéficiaires.",
    ],
    funding: "Budget global annoncé : 1 200 000 €.",
    conclusion:
      "Ce programme constitue une opportunité pour les entreprises technologiques et les organismes de formation souhaitant développer des solutions éducatives, former de nouveaux talents et favoriser l’accès à l’emploi.",
  },
  {
    id: 6,
    title: "Logistique, Mobilité & Supply Chain Solidaire",
    category: "logistics",
    budget: 1_500_000,
    image: "/images/projects/logistique.jpg",
    imageAlt:
      "Illustration d’une équipe préparant des livraisons de biens essentiels dans un entrepôt.",
    summary:
      "Cet appel à projets vise à améliorer les systèmes de transport, de stockage et de distribution des biens essentiels, notamment dans le cadre des opérations humanitaires et sociales.",
    applicants: [
      "Les entreprises de transport.",
      "Les sociétés de logistique.",
      "Les fournisseurs de solutions de gestion de flotte.",
      "Les entreprises spécialisées dans le stockage.",
      "Les opérateurs de transport et de distribution.",
    ],
    eligibleProjects: [
      "Optimisation du transport de matériel humanitaire.",
      "Amélioration de l’acheminement des produits essentiels.",
      "Création ou modernisation d’entrepôts logistiques.",
      "Acquisition de véhicules adaptés au transport de marchandises.",
      "Développement de solutions de gestion de flotte.",
      "Mutualisation des moyens logistiques entre plusieurs organisations.",
      "Réduction des coûts de transport et de distribution.",
    ],
    conditions: [
      "Démontrer leur capacité à optimiser les opérations logistiques.",
      "Présenter un dispositif de transport fiable.",
      "Contribuer à la réduction des coûts opérationnels.",
      "Garantir une bonne traçabilité des marchandises.",
      "Présenter un impact social ou humanitaire mesurable.",
    ],
    funding:
      "Budget global annoncé : 1 500 000 €. Les montants individuels ne sont pas précisés.",
    conclusion:
      "Ce programme s’adresse aux entreprises souhaitant moderniser leurs infrastructures logistiques et développer des solutions de transport plus efficaces au service des populations et des opérations à impact social.",
  },
  {
    id: 7,
    title:
      "Programme « Infrastructures & Accès Universel à l’Eau et à l’Énergie »",
    category: "energy",
    budget: 2_500_000,
    image: "/images/projects/eau-energie.jpg",
    imageAlt:
      "Illustration d’une station rurale de pompage d’eau alimentée par l’énergie solaire.",
    summary:
      "Ce programme vise à financer des infrastructures essentielles permettant d’améliorer durablement l’accès à l’électricité et à l’eau potable, notamment dans les zones rurales et les territoires insuffisamment desservis.",
    applicants: [
      "Les groupes énergétiques.",
      "Les industriels spécialisés dans le traitement de l’eau.",
      "Les entreprises de BTP.",
      "Les bureaux d’ingénierie.",
      "Les entreprises spécialisées dans les infrastructures durables.",
    ],
    eligibleProjects: [
      "Installation de mini-réseaux solaires autonomes.",
      "Construction de stations de potabilisation de l’eau.",
      "Électrification des établissements hospitaliers.",
      "Équipement énergétique des écoles.",
      "Développement d’infrastructures dans les zones rurales isolées.",
      "Déploiement de solutions autonomes d’accès à l’eau et à l’énergie.",
    ],
    conditions: [
      "Présenter une faisabilité technique et financière solide.",
      "Garantir la durabilité des installations.",
      "Répondre aux besoins essentiels des populations.",
      "Démontrer leur capacité à assurer la maintenance des équipements.",
      "Présenter un impact territorial mesurable.",
    ],
    funding:
      "Budget global annoncé : 2 500 000 €. Financement indicatif par projet ou consortium : 500 000 à 1 000 000 €.",
    fundingRange: {
      min: 500_000,
      max: 1_000_000,
      unit: "projet ou consortium",
    },
    conclusion:
      "Ce programme cible principalement les projets d’infrastructures de grande utilité publique, capables d’améliorer l’accès à l’eau potable et à l’énergie dans les établissements essentiels et les communautés insuffisamment desservies.",
  },
  {
    id: 8,
    title:
      "Programme « Santé Publique, Équipement Hospitalier & Autonomie à Grande Échelle »",
    category: "health",
    budget: 3_900_000,
    image: "/images/projects/sante-publique.jpg",
    imageAlt:
      "Illustration d’ingénieurs biomédicaux inspectant les équipements d’un service hospitalier.",
    summary:
      "Ce programme vise à renforcer les capacités des établissements de santé, améliorer les équipements hospitaliers et développer des solutions de prise en charge des personnes dépendantes ou vulnérables.",
    applicants: [
      "Les groupes pharmaceutiques.",
      "Les fabricants d’équipements biomédicaux.",
      "Les entreprises spécialisées dans la Silver Economy.",
      "Les réseaux d’établissements de santé.",
      "Les fournisseurs de dispositifs médicaux.",
    ],
    eligibleProjects: [
      "Équipement complet de centres hospitaliers.",
      "Fourniture de matériel médical et biomédical.",
      "Acquisition de dispositifs d’assistance aux personnes dépendantes.",
      "Développement de solutions pour les personnes âgées.",
      "Création d’unités mobiles de soins.",
      "Modernisation des infrastructures médicales.",
      "Amélioration de l’accès aux équipements de diagnostic et de traitement.",
    ],
    conditions: [
      "Répondre à des besoins sanitaires identifiés.",
      "Présenter des équipements conformes aux normes applicables.",
      "Démontrer leur capacité de déploiement à grande échelle.",
      "Prévoir la maintenance et le suivi des équipements.",
      "Présenter un impact positif sur l’accès aux soins.",
    ],
    funding:
      "Budget global annoncé : 3 900 000 €. Financement indicatif par projet : 500 000 à 2 500 000 €.",
    fundingRange: { min: 500_000, max: 2_500_000, unit: "projet" },
    conclusion:
      "Ce programme constitue une opportunité importante pour les entreprises médicales et les réseaux de soins souhaitant développer des projets d’envergure dans le secteur de la santé publique.",
  },
  {
    id: 9,
    title:
      "Programme « Souveraineté Alimentaire, Agro-Industrie & Chaîne Logistique »",
    category: "food",
    budget: 5_000_000,
    image: "/images/projects/souverainete.jpg",
    imageAlt:
      "Illustration d’un complexe agro-industriel avec silos et infrastructures de transformation alimentaire.",
    summary:
      "Ce programme vise à soutenir des projets agro-industriels de grande envergure afin de renforcer la production, la transformation et la distribution alimentaire à grande échelle.",
    applicants: [
      "Les grands groupes agroalimentaires.",
      "Les industriels de la transformation agricole.",
      "Les entreprises spécialisées dans la chaîne du froid.",
      "Les grands opérateurs de transport et de distribution.",
      "Les entreprises de stockage et de logistique alimentaire.",
    ],
    eligibleProjects: [
      "Création d’unités industrielles de transformation agricole.",
      "Construction de plateformes de stockage réfrigéré.",
      "Développement d’infrastructures de conservation alimentaire.",
      "Mise en place de corridors logistiques.",
      "Modernisation des chaînes d’approvisionnement.",
      "Développement de systèmes de distribution alimentaire à grande échelle.",
    ],
    conditions: [
      "Présenter une capacité opérationnelle importante.",
      "Démontrer leur viabilité économique.",
      "Contribuer à la sécurisation des approvisionnements alimentaires.",
      "Favoriser la transformation locale.",
      "Prévoir des infrastructures adaptées aux volumes traités.",
      "Démontrer un impact économique et social significatif.",
    ],
    funding:
      "Budget global annoncé : 5 000 000 €. Financement indicatif par projet : 600 000 à 2 500 000 €.",
    fundingRange: { min: 600_000, max: 2_500_000, unit: "projet" },
    conclusion:
      "Ce programme s’adresse principalement aux entreprises agro-industrielles capables de porter des projets structurants et de contribuer à la souveraineté alimentaire des territoires.",
  },
  {
    id: 10,
    title:
      "Programme « Transformation Numérique, Inclusion & Campus des Compétences »",
    category: "digital",
    budget: 7_000_000,
    image: "/images/projects/campus.jpg",
    imageAlt:
      "Illustration d’un campus de formation aux métiers du numérique et aux nouvelles technologies.",
    summary:
      "Ce programme ambitionne de soutenir la transformation numérique des territoires, de développer les infrastructures de connectivité et de créer des centres de formation aux métiers d’avenir.",
    applicants: [
      "Les entreprises de services numériques (ESN).",
      "Les opérateurs de télécommunications.",
      "Les grands groupes spécialisés dans l’éducation.",
      "Les entreprises d’ingénierie pédagogique.",
      "Les acteurs de la formation professionnelle et technologique.",
    ],
    eligibleProjects: [
      "Déploiement d’infrastructures de connectivité.",
      "Création de campus numériques.",
      "Construction de centres de formation professionnelle.",
      "Formation aux métiers du numérique et aux nouvelles technologies.",
      "Développement de programmes d’insertion professionnelle.",
      "Mise en place de plateformes d’apprentissage.",
      "Développement des compétences liées aux métiers d’avenir.",
    ],
    conditions: [
      "Présenter une stratégie de déploiement structurée.",
      "Répondre aux besoins du marché de l’emploi.",
      "Favoriser l’inclusion numérique.",
      "Prévoir des objectifs de formation mesurables.",
      "Démontrer leur capacité à créer des opportunités professionnelles durables.",
    ],
    funding:
      "Budget global annoncé : 7 000 000 €. Financement indicatif par projet : 800 000 à 4 500 000 €.",
    fundingRange: { min: 800_000, max: 4_500_000, unit: "projet" },
    conclusion:
      "Ce programme s’adresse aux grands acteurs du numérique, des télécommunications et de l’éducation capables de développer des infrastructures et des dispositifs de formation à grande échelle.",
  },
  {
    id: 11,
    title:
      "Fonds spécial « Projet Novae — Alliances Stratégiques & Innovation Sociale »",
    category: "strategic",
    budget: 10_000_000,
    image: "/images/projects/novae.svg",
    imageAlt:
      "Illustration graphique d’un réseau d’alliances entre plusieurs partenaires autour d’un projet commun.",
    summary:
      "Le Fonds spécial Projet Novae est destiné à soutenir des projets intégrés de grande envergure, portés par plusieurs organisations travaillant ensemble pour répondre aux besoins économiques, sociaux et infrastructurels d’un territoire.",
    applicantIntro: "Les consortiums multi-acteurs réunissant notamment :",
    applicants: [
      "De grandes entreprises.",
      "Des PME innovantes.",
      "Des ONG et associations locales.",
      "Des partenaires techniques et institutionnels.",
      "Des acteurs spécialisés dans le développement territorial.",
    ],
    projectIntro:
      "Les projets doivent combiner plusieurs domaines d’intervention, notamment :",
    eligibleProjects: [
      "Construction ou modernisation d’infrastructures.",
      "Amélioration de l’accès aux soins et aux équipements médicaux.",
      "Développement de programmes de formation professionnelle.",
      "Création d’activités génératrices de revenus.",
      "Soutien à l’entrepreneuriat local.",
      "Autonomisation économique des populations.",
      "Développement de solutions sociales innovantes.",
    ],
    conditions: [
      "Être portés par un consortium structuré.",
      "Présenter une stratégie d’intervention globale.",
      "Définir clairement les responsabilités de chaque partenaire.",
      "Démontrer un impact social et économique mesurable.",
      "Prévoir un dispositif de suivi et d’évaluation sur 24 à 36 mois.",
      "Présenter un budget consolidé et détaillé.",
      "Garantir la transparence dans la gestion des ressources.",
    ],
    funding:
      "Budget global annoncé : 10 000 000 €. Financement indicatif par consortium : 3 000 000 à 5 000 000 €. Durée indicative de mesure d’impact : 24 à 36 mois.",
    fundingRange: { min: 3_000_000, max: 5_000_000, unit: "consortium" },
    impactDuration: "24 à 36 mois",
    conclusion:
      "Le Fonds spécial Projet Novae représente le programme le plus ambitieux de cette série. Il vise à financer des initiatives globales associant plusieurs acteurs autour d’une stratégie commune de développement territorial et d’innovation sociale.",
  },
];

export const TOTAL_PROJECT_BUDGET = PROJECT_CALLS.reduce(
  (sum, project) => sum + project.budget,
  0,
);
export const LATER_PROGRAMMES_BUDGET = PROJECT_CALLS.filter(
  (project) => project.id >= 4,
).reduce((sum, project) => sum + project.budget, 0);

export function formatProjectBudget(amount: number): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(amount);
}
