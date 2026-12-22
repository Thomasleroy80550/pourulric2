// Require a complete, recognisable compliment rather than a positive keyword in a mixed sentence.
const POSITIVE_SENTENCES = [
  /^(?:(?:nous avons|on a|j'ai) passe un |un )?(?:tres bon|excellent|merveilleux|superbe|magnifique|agreable|tres agreable|super) (?:sejour|week[ -]end|moment)(?: (?:en famille|entre amis|dans ce logement|dans cette maison|chez vous))?$/,
  /^(?:(?:nous avons passe|on a passe) de |de )?(?:tres belles|magnifiques|excellentes|superbes|tres bonnes) vacances(?: en famille)?$/,
  /^(?:tout (?:etait|est) (?:parfait|impeccable|super|au top)|c'etait (?:parfait|genial|super|formidable)|(?:je recommande|nous recommandons)(?: vivement| chaleureusement| sans hesitation| a 100\s*%)?|nous reviendrons(?: avec (?:grand )?plaisir)?|on reviendra(?: avec plaisir)?)$/,
  /^(?:(?:le |la |l'))?(?:logement|maison|appartement|studio|gite|hebergement|accueil|emplacement|sejour) (?:(?:est|etait) )?(?:(?:tres |vraiment |parfaitement )?(?:propre|agreable|confortable|chaleureux|chaleureuse|impeccable|parfaite?|paisible|calme|magnifique|superbe|excellente?|ideale?|bien situee?|bien equipee?|fonctionnel(?:le)?)(?:\s*,\s*(?:et )?| et |$))+$/,
  /^(?:merci (?:beaucoup )?pour (?:votre accueil|ce (?:tres beau|tres bon|magnifique|merveilleux|formidable) sejour)|(?:nous avons|on a|j'ai) (?:adore|beaucoup apprecie) (?:notre sejour|le logement|la maison|l'appartement)|(?:tres bon|excellent|superbe|magnifique|chaleureux) (?:accueil|logement|appartement|emplacement))$/,
  /^(?:(?:we had|i had) a |a )?(?:wonderful|lovely|excellent|amazing|fantastic|great|perfect) (?:stay|weekend|holiday|experience)(?: with (?:our|the) family)?$/,
  /^(?:(?:we|i) (?:would )?highly recommend(?: it| this (?:place|property))?|highly recommended|we loved (?:our stay|the house|the apartment|this place)|everything was (?:perfect|excellent|wonderful)|we would love to come back)$/,
  /^(?:sehr schoner|wunderschoner|toller|wunderbarer|perfekter) aufenthalt$|^(?:alles war perfekt|wir kommen gerne wieder|zeer fijn verblijf|heerlijk verblijf|geweldig verblijf|alles was perfect)$/,
];

const MIXED_OR_NEGATIVE = /\b(?:mais|cependant|toutefois|neanmoins|par contre|en revanche|malheureusement|dommage|bemol|pas|decu\w*|deception|manque\w*|sale|salete|poussiere|bruit|bruyant\w*|odeur|humidite|panne|casse\w*|probleme\w*|mauvais\w*|a ameliorer|a revoir|a fuir|deconseill\w*|arnaque|horrible|mediocre|moisissure\w*|but|however|unfortunately|although|except|not|never|dirty|noisy|broken|issues?|disappoint\w*|avoid|awful|terrible|aber|leider|nicht|maar|helaas|niet)\b|points\s+negatifs\s*:/i;

function normalize(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
}

export function findPositiveHolidayExcerpt(text: string, title: string): string | null {
  const review = text.replace(/<br\s*\/?>/gi, '\n').trim();
  if (MIXED_OR_NEGATIVE.test(normalize(`${title}\n${review}`))) return null;

  const sentences = review.replace(/([.!?…])\s+/g, '$1\n').split(/\n+/);
  let best = '';
  let excerpt = '';
  for (const sentence of sentences) {
    const original = sentence.trim();
    const match = normalize(original).replace(/[.!]+$/, '').trim();
    if (original.length === 0 || original.length > 240 || !POSITIVE_SENTENCES.some((pattern) => pattern.test(match))) {
      excerpt = '';
      continue;
    }
    excerpt = excerpt && excerpt.length + original.length + 1 <= 240 ? `${excerpt} ${original}` : original;
    if (excerpt.length > best.length) best = excerpt;
  }
  return best.length >= 12 ? best : null;
}
