export interface Stage {
  id: string;
  label: string;
  kicker: string;
  /** Kurzer Erkenntnis-Impuls: ein Satz, der die Stufe trägt. */
  insight: string;
}

export const STAGES: Stage[] = [
  { id: "zelle", label: "Zelle", kicker: "01", insight: "Teil und Ganzes zugleich." },
  { id: "skala", label: "Skala", kicker: "02", insight: "Die Skala endet nicht. Sie wechselt nur das Fenster." },
  { id: "dichte", label: "Dichte", kicker: "03", insight: "Kein anderer Ort. Eine andere Auflösung." },
  {
    id: "organisation",
    label: "Organisation",
    kicker: "04",
    insight: "Autorität liegt in der Resonanz, nicht in der Position.",
  },
  { id: "impuls", label: "33. Impuls", kicker: "05", insight: "Die Welle wandert nicht weiter. Sie ist da." },
  {
    id: "kohaerenz",
    label: "Kohärenz",
    kicker: "06",
    insight: "Geteilte Referenz macht aus vielen Stimmen ein Feld.",
  },
  {
    id: "pruefung",
    label: "Prüfung",
    kicker: "07",
    insight: "Die eigene Frequenz halten, damit sie mitschwingen kann.",
  },
];

export interface Scale {
  name: string;
  span: string;
  madeOf: string;
  partOf: string;
  body: string;
  jump: string;
}

export const SCALES: Scale[] = [
  {
    name: "Subatomare Felder",
    span: "Augenblicke",
    madeOf: "reiner Dynamik",
    partOf: "Atomen",
    body: "Wahrscheinlichkeitsfelder ohne feste Form. Hier gibt es noch kaum eine Pyramide, nur lokale Wechselwirkung.",
    jump: "Kohärenz der Wellenfunktionen lässt stabile Teilchen entstehen.",
  },
  {
    name: "Atome und Moleküle",
    span: "Bindungen über Sekunden bis Jahre",
    madeOf: "Teilchen",
    partOf: "Zellen",
    body: "Feste Bindungen, Elektronenbahnen als erste stabile Ordnung um einen Kern. Eigenschaften eines Moleküls stecken nicht in einem einzelnen Atom.",
    jump: "Viele Atome werden zu einer Funktion, die keines von ihnen allein hat.",
  },
  {
    name: "Zellen",
    span: "Minuten bis Jahre",
    madeOf: "Molekülen",
    partOf: "Geweben",
    body: "Eine Membran setzt die Grenze. Organellen haben spezialisierte Aufgaben. Die erste klare innere Ordnung — und schon Austausch in beide Richtungen.",
    jump: "Zellen schließen sich zu Gewebe. Die Grenze bleibt, der Fluss wird feldförmig.",
  },
  {
    name: "Gewebe und Organe",
    span: "Jahre bis Jahrzehnte",
    madeOf: "Zellen",
    partOf: "einem Organismus",
    body: "Spezialisierte Verbände mit leitenden Bahnen. Innen noch pyramidal, nach außen schon ein Resonanzraum: Nerven, Gefäße, Feld.",
    jump: "Organe bilden einen Körper. Steuerung verteilt sich.",
  },
  {
    name: "Individuum",
    span: "ein Leben",
    madeOf: "Organen",
    partOf: "sozialen Holons",
    body: "Nervensystem und Aufmerksamkeit koordinieren. Das ist die klassische Pyramide der Wahrnehmung — und zugleich die Zelle eines größeren Feldes.",
    jump: "Innere Kohärenz macht die eigene Pyramide durchlässig, ohne die Funktion zu löschen.",
  },
  {
    name: "Soziale Holons",
    span: "Generationen",
    madeOf: "Menschen",
    partOf: "der Biosphäre",
    body: "Gruppen, Kulturen, Institutionen. Lange war das vor allem Hierarchie. Bei genug Kohärenz wird die Gruppe zum Organ eines größeren Körpers.",
    jump: "Information fließt nicht mehr nur von oben, sondern durch Resonanz.",
  },
  {
    name: "Gaia",
    span: "Jahrmillionen bis Jahrmilliarden",
    madeOf: "Ökosystemen und Kulturen",
    partOf: "einem Sonnensystem",
    body: "Die Biosphäre als Körper. Alte Machtstrukturen liegen noch darüber. Das planetare Feld kann zum Resonanzraum werden, ohne die Zellen zu ersetzen.",
    jump: "Zentrum und Peripherie bestehen gleichzeitig. Keine Spitze beherrscht die anderen Ebenen.",
  },
  {
    name: "Sonnensystem",
    span: "Milliarden Jahre",
    madeOf: "Planeten",
    partOf: "einer Galaxie",
    body: "Die Erde ist hier Zelle. Der Zyklus ist so lang, dass kein einzelnes Bewusstsein ihn als Kette von Ereignissen durchläuft.",
    jump: "Ordnung hält sich als Feld, nicht als Erinnerung an Abfolgen.",
  },
  {
    name: "Galaxie",
    span: "kaum als Abfolge erlebbar",
    madeOf: "Sternsystemen",
    partOf: "einem Galaxienhaufen",
    body: "Ein Holon höherer Ordnung. Die Form schwingt langsamer: weniger rasche Wechsel, größere Stabilität zwischen den Übergängen.",
    jump: "Was von außen lange Dauer ist, kann von innen als gegenwärtiges Feld erscheinen.",
  },
  {
    name: "Galaxienhaufen",
    span: "länger als jede einzelne Beobachtung",
    madeOf: "Galaxien",
    partOf: "einem noch größeren Organismus",
    body: "Die letzte Stufe, die wir von hier noch benennen können. Dahinter ist das beobachtbare Universum vielleicht selbst nur eine Zelle.",
    jump: "Die Skala endet nicht. Sie wechselt nur das Fenster.",
  },
];

export const START_SCALE = 4;

export const DENSITY = [
  {
    title: "Grobstofflich",
    body: "Information wird in feste, wiederholbare Struktur gepresst, damit das Feld stabil bleibt. Hier wird Hierarchie sichtbar und hart.",
  },
  {
    title: "Dieselbe Sache, weniger Zwang",
    body: "Nicht ein anderer Ort. Eine andere Auflösung. Der Fluss ist noch da, die Tropfen werden wieder als Fluss erkennbar.",
  },
  {
    title: "Feinstofflich",
    body: "Der Austausch läuft in beide Richtungen. Das fühlt sich nicht nach Befehl an, sondern nach Resonanz. Oft „fünfte Dimension“ genannt — ein Schnitt, keine weitere Etage.",
  },
];

export const ORGANISATION = [
  {
    title: "Pyramide",
    body: "Macht und Information fließen vor allem nach unten. Das hält die Form — und staut sich, wenn niemand zurückmeldet.",
  },
  {
    title: "Übergang",
    body: "Die Knoten lösen sich aus der Spitze. Rückwege werden sichtbar. Die alte Form trägt noch, aber sie ist nicht mehr die einzige Ordnung.",
  },
  {
    title: "Holarchie",
    body: "Jede Ebene bleibt unterscheidbar und ist zugleich durchlässig. Autorität liegt in der Resonanz, nicht in der Position. Die Pyramide bleibt als Funktion, nicht als Herrschaft.",
  },
];

export const LAWS = ["Geist", "Entsprechung", "Schwingung", "Polarität", "Rhythmus", "Ursache und Wirkung", "Geschlecht"];

export interface Question {
  prompt: string;
  choices: string[];
  answer: number;
  why: string;
}

export const QUIZ: Question[] = [
  {
    prompt: "Was ist ein Holon?",
    choices: ["Nur ein Teil, der im Ganzen verschwindet", "Gleichzeitig Teil und Ganzes", "Nur das größte Ganze"],
    answer: 1,
    why: "Ein Holon behält seine Funktion und ist zugleich Zelle der nächsten Ebene. Die kleineren Einheiten werden nicht gelöscht.",
  },
  {
    prompt: "Der 32. Impuls ist …",
    choices: [
      "die höchste Verfeinerung innerhalb der alten Skala",
      "der Sprung, der die eigene Skala überschreitet",
      "das Ende jeder Form",
    ],
    answer: 0,
    why: "Der 32. Impuls macht die Zelle klar und kohärent. Die nächste Ebene bleibt dabei noch außen. Die Pyramide wird verfeinert, nicht überschritten.",
  },
  {
    prompt: "Was wechselt im 33. Impuls?",
    choices: [
      "Materie wird zu einer anderen Substanz",
      "Die Wahrnehmung: von „Ich bin in der Schöpfung“ zu „Ich bin die Schöpfung, die sich durch viele Zellen ausdrückt“",
      "Alle Unterschiede fallen ins Formlose",
    ],
    answer: 1,
    why: "Es ist kein Verschmelzen. Die eigene Funktion bleibt. Die nächste Skala wird als erweiterte Identität erkannt, nicht als Außen.",
  },
  {
    prompt: "Wie fließt Information in der Pyramide?",
    choices: ["Vor allem von oben nach unten", "Gleichmäßig in alle Richtungen", "Nur von unten nach oben"],
    answer: 0,
    why: "Wenige an der Spitze steuern viele darunter. Das hält Stabilität durch Kontrolle — und erzeugt Stau, wenn die Rückkopplung fehlt.",
  },
  {
    prompt: "Worin liegt Autorität in der Holarchie?",
    choices: ["In der Position an der Spitze", "In der Resonanz selbst", "In der lautesten Zelle"],
    answer: 1,
    why: "Jede Ebene bleibt autonom und durchlässig. Der Fluss ist bidirektional. Die Pyramide bleibt als Spezialisierung, verliert aber die absolute Herrschaft.",
  },
  {
    prompt: "Zeit auf höheren Holons ist …",
    choices: [
      "objektiv kürzer und subjektiv enger",
      "objektiv länger, subjektiv weniger eine Kette",
      "auf allen Skalen identisch",
    ],
    answer: 1,
    why: "Ein Planet dauert länger als eine Zelle. Mit mehr Kohärenz wird diese Dauer weniger als enge Abfolge erlebt und mehr als stehendes Feld.",
  },
];
