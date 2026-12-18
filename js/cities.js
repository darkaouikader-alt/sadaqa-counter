// Petite liste de villes intégrée (hors ligne) pour choisir sa position sans GPS.
// [nom, pays, latitude, longitude] — ajoute librement les tiennes.
export const CITIES = [
  // France
  ['Paris', 'France', 48.8566, 2.3522],
  ['Marseille', 'France', 43.2965, 5.3698],
  ['Lyon', 'France', 45.764, 4.8357],
  ['Toulouse', 'France', 43.6047, 1.4442],
  ['Nice', 'France', 43.7102, 7.262],
  ['Nantes', 'France', 47.2184, -1.5536],
  ['Strasbourg', 'France', 48.5734, 7.7521],
  ['Montpellier', 'France', 43.6108, 3.8767],
  ['Bordeaux', 'France', 44.8378, -0.5792],
  ['Lille', 'France', 50.6292, 3.0573],
  ['Rennes', 'France', 48.1173, -1.6778],
  ['Reims', 'France', 49.2583, 4.0317],
  ['Saint-Étienne', 'France', 45.4397, 4.3872],
  ['Toulon', 'France', 43.1242, 5.928],
  ['Le Havre', 'France', 49.4944, 0.1079],
  ['Grenoble', 'France', 45.1885, 5.7245],
  ['Dijon', 'France', 47.322, 5.0415],
  ['Angers', 'France', 47.4784, -0.5632],
  ['Nîmes', 'France', 43.8367, 4.3601],
  ['Clermont-Ferrand', 'France', 45.7772, 3.087],
  ['Le Mans', 'France', 48.0061, 0.1996],
  ['Aix-en-Provence', 'France', 43.5297, 5.4474],
  ['Brest', 'France', 48.3904, -4.4861],
  ['Tours', 'France', 47.3941, 0.6848],
  ['Amiens', 'France', 49.8941, 2.2958],
  ['Limoges', 'France', 45.8336, 1.2611],
  ['Perpignan', 'France', 42.6887, 2.8948],
  ['Metz', 'France', 49.1193, 6.1757],
  ['Nancy', 'France', 48.6921, 6.1844],
  ['Besançon', 'France', 47.2378, 6.0241],
  ['Orléans', 'France', 47.903, 1.9093],
  ['Rouen', 'France', 49.4432, 1.0999],
  ['Mulhouse', 'France', 47.7508, 7.3359],
  ['Caen', 'France', 49.1829, -0.3707],
  ['Avignon', 'France', 43.9493, 4.8055],
  ['Roubaix', 'France', 50.6942, 3.1746],
  ['Saint-Denis', 'France', 48.9362, 2.3574],
  ['Argenteuil', 'France', 48.9472, 2.2467],
  ['Montreuil', 'France', 48.8638, 2.4485],
  ['Créteil', 'France', 48.7904, 2.4556],
  ['Poitiers', 'France', 46.5802, 0.3404],
  ['Pau', 'France', 43.2951, -0.3708],
  ['La Rochelle', 'France', 46.1603, -1.1511],
  ['Ajaccio', 'France', 41.9192, 8.7386],
  ['Saint-Denis (La Réunion)', 'France', -20.8821, 55.4507],
  ['Mamoudzou (Mayotte)', 'France', -12.7806, 45.2279],
  // Europe
  ['Bruxelles', 'Belgique', 50.8503, 4.3517],
  ['Anvers', 'Belgique', 51.2194, 4.4025],
  ['Liège', 'Belgique', 50.6326, 5.5797],
  ['Charleroi', 'Belgique', 50.4108, 4.4446],
  ['Genève', 'Suisse', 46.2044, 6.1432],
  ['Lausanne', 'Suisse', 46.5197, 6.6323],
  ['Zurich', 'Suisse', 47.3769, 8.5417],
  ['Luxembourg', 'Luxembourg', 49.6116, 6.1319],
  ['Londres', 'Royaume-Uni', 51.5074, -0.1278],
  ['Birmingham', 'Royaume-Uni', 52.4862, -1.8904],
  ['Madrid', 'Espagne', 40.4168, -3.7038],
  ['Barcelone', 'Espagne', 41.3874, 2.1686],
  ['Rome', 'Italie', 41.9028, 12.4964],
  ['Milan', 'Italie', 45.4642, 9.19],
  ['Berlin', 'Allemagne', 52.52, 13.405],
  ['Francfort', 'Allemagne', 50.1109, 8.6821],
  ['Amsterdam', 'Pays-Bas', 52.3676, 4.9041],
  ['Rotterdam', 'Pays-Bas', 51.9244, 4.4777],
  ['Istanbul', 'Turquie', 41.0082, 28.9784],
  ['Sarajevo', 'Bosnie-Herzégovine', 43.8563, 18.4131],
  // Maghreb et Afrique
  ['Casablanca', 'Maroc', 33.5731, -7.5898],
  ['Rabat', 'Maroc', 34.0209, -6.8416],
  ['Marrakech', 'Maroc', 31.6295, -7.9811],
  ['Fès', 'Maroc', 34.0181, -5.0078],
  ['Tanger', 'Maroc', 35.7595, -5.834],
  ['Oujda', 'Maroc', 34.6814, -1.9086],
  ['Agadir', 'Maroc', 30.4278, -9.5981],
  ['Nador', 'Maroc', 35.1681, -2.9335],
  ['Alger', 'Algérie', 36.7538, 3.0588],
  ['Oran', 'Algérie', 35.6971, -0.6308],
  ['Constantine', 'Algérie', 36.365, 6.6147],
  ['Annaba', 'Algérie', 36.9, 7.7667],
  ['Tlemcen', 'Algérie', 34.8783, -1.315],
  ['Sétif', 'Algérie', 36.1911, 5.4137],
  ['Béjaïa', 'Algérie', 36.7509, 5.0567],
  ['Tizi Ouzou', 'Algérie', 36.7169, 4.0497],
  ['Tunis', 'Tunisie', 36.8065, 10.1815],
  ['Sfax', 'Tunisie', 34.7406, 10.7603],
  ['Sousse', 'Tunisie', 35.8256, 10.6084],
  ['Tripoli', 'Libye', 32.8872, 13.1913],
  ['Le Caire', 'Égypte', 30.0444, 31.2357],
  ['Dakar', 'Sénégal', 14.7167, -17.4677],
  ['Bamako', 'Mali', 12.6392, -8.0029],
  ['Abidjan', 'Côte d’Ivoire', 5.36, -4.0083],
  ['Nouakchott', 'Mauritanie', 18.0735, -15.9582],
  ['Niamey', 'Niger', 13.5116, 2.1254],
  ['Conakry', 'Guinée', 9.6412, -13.5784],
  ['Djibouti', 'Djibouti', 11.5721, 43.1456],
  ['Moroni', 'Comores', -11.7172, 43.2473],
  // Moyen-Orient
  ['La Mecque', 'Arabie saoudite', 21.3891, 39.8579],
  ['Médine', 'Arabie saoudite', 24.5247, 39.5692],
  ['Djeddah', 'Arabie saoudite', 21.4858, 39.1925],
  ['Riyad', 'Arabie saoudite', 24.7136, 46.6753],
  ['Dubaï', 'Émirats arabes unis', 25.2048, 55.2708],
  ['Doha', 'Qatar', 25.2854, 51.531],
  ['Amman', 'Jordanie', 31.9454, 35.9284],
  ['Jérusalem', '', 31.7683, 35.2137],
  ['Beyrouth', 'Liban', 33.8938, 35.5018],
  // Amériques, Asie, Océanie
  ['Montréal', 'Canada', 45.5017, -73.5673],
  ['New York', 'États-Unis', 40.7128, -74.006],
  ['Jakarta', 'Indonésie', -6.2088, 106.8456],
  ['Kuala Lumpur', 'Malaisie', 3.139, 101.6869],
  ['Karachi', 'Pakistan', 24.8607, 67.0011],
  ['Dacca', 'Bangladesh', 23.8103, 90.4125],
  ['Tokyo', 'Japon', 35.6762, 139.6503],
  ['Sydney', 'Australie', -33.8688, 151.2093],
];

const strip = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’'\-]/g, ' ');

/** Recherche tolérante (sans accents, début de mot). */
export function searchCities(query, limit = 8) {
  const q = strip(query.trim());
  if (!q) return [];
  const scored = [];
  for (const c of CITIES) {
    const name = strip(c[0]);
    let score = -1;
    if (name.startsWith(q)) score = 0;
    else if (name.split(/\s+/).some((w) => w.startsWith(q))) score = 1;
    else if (name.includes(q) || strip(c[1]).startsWith(q)) score = 2;
    if (score >= 0) scored.push([score, c]);
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1][0].localeCompare(b[1][0], 'fr')).slice(0, limit).map((x) => x[1]);
}

/** Ville connue la plus proche (à moins de `maxKm`), ou null. */
export function nearestCityName(lat, lon, distanceFn, maxKm = 25) {
  let best = null;
  for (const c of CITIES) {
    const d = distanceFn(lat, lon, c[2], c[3]);
    if (!best || d < best.d) best = { c, d };
  }
  return best && best.d < maxKm ? best.c[0] : null;
}
