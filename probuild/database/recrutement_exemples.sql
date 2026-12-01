SET NAMES utf8mb4;
-- Offres d'EXEMPLE pour tester l'affichage. À modifier ou supprimer depuis l'espace gestion avant la mise en ligne.
USE probuild;
INSERT INTO offres_emploi (titre, type_contrat, resume, missions, profil, avantages, salaire) VALUES
('Maçon', 'cdi', 'Rejoignez nos équipes pour des chantiers de rénovation et de gros œuvre à Paris.',
 'Réaliser et reprendre des murs, cloisons et dalles\nOuvrir des baies et réaliser des ouvertures\nLire les plans et respecter les consignes du chef de chantier\nMaintenir le chantier propre et sécurisé',
 'Expérience de 2 ans minimum en maçonnerie ou rénovation\nAutonomie et sens du travail soigné\nPermis B apprécié',
 'Chantiers variés à Paris\nÉquipement fourni\nFormations prises en charge', 'Selon expérience'),
('Chef de chantier', 'cdi', 'Pilotez plusieurs chantiers de rénovation de A à Z, avec une équipe d''artisans.',
 'Organiser et suivre les chantiers (planning, équipes, matériel)\nÊtre l''interlocuteur des clients\nContrôler la qualité et la sécurité\nRemonter l''avancement au gérant',
 'Expérience en conduite de travaux ou chef d''équipe\nBon relationnel et sens de l''organisation\nPermis B',
 'Véhicule de service\nÉvolution possible', 'Selon profil'),
('Carreleur', 'cdd', 'Poses de carrelage et faïence dans des appartements et salles de bain.',
 'Préparer les supports et poser carrelage et faïence\nRéaliser des douches à l''italienne\nFinitions et joints soignés',
 '3 ans d''expérience en carrelage\nRigueur et précision', 'Outillage fourni', 'Selon expérience');
