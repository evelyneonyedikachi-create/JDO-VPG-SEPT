import type { LernwortItem } from '../types/lernwoerter';

export type LernwortImage = {
  word: string;
  example: string;
  src: string;
  width: number;
  height: number;
  origin: 'founder-reviewed-generation' | 'generated-photo';
  review: 'direct' | 'contextual';
};

// Original AI-generated photographs, stored locally; no external image service.
// IDs are stable curriculum IDs. The example records the intended meaning.
export const LERNWORT_IMAGES: Readonly<Record<string, LernwortImage>> = {
  w1_zimmer: {"word":"Zimmer","example":"Ich räume mein Zimmer auf.","src":"/lernwoerter/zimmer.webp","width":416,"height":412,"origin":"generated-photo","review":"direct"},
  w1_schwimmen: {"word":"schwimmen","example":"Er schwimmt im See.","src":"/lernwoerter/schwimmen.webp","width":417,"height":412,"origin":"generated-photo","review":"direct"},
  w1_messer: {"word":"Messer","example":"Du legst das Messer vorsichtig hin.","src":"/lernwoerter/messer.webp","width":417,"height":411,"origin":"generated-photo","review":"direct"},
  w1_kuss: {"word":"Kuss","example":"Er gibt seiner Mutter einen Kuss.","src":"/lernwoerter/kuss.webp","width":416,"height":411,"origin":"generated-photo","review":"direct"},
  w1_rennen: {"word":"rennen","example":"Du rennst schnell zum Bus.","src":"/lernwoerter/rennen.webp","width":417,"height":411,"origin":"generated-photo","review":"direct"},
  w1_passen: {"word":"passen","example":"Wir passen gut zusammen.","src":"/lernwoerter/passen.webp","width":414,"height":414,"origin":"generated-photo","review":"contextual"},
  w1_duenn: {"word":"dünn","example":"Er schneidet eine dünne Scheibe Käse.","src":"/lernwoerter/duenn.webp","width":414,"height":414,"origin":"generated-photo","review":"direct"},
  w1_brennen: {"word":"brennen","example":"Das Holz brennt hell im Kamin.","src":"/lernwoerter/brennen.webp","width":414,"height":414,"origin":"generated-photo","review":"direct"},
  w1_schloss: {"word":"Schloss","example":"Wir besuchen das alte Schloss.","src":"/lernwoerter/schloss.webp","width":414,"height":414,"origin":"generated-photo","review":"direct"},
  w1_kennen: {"word":"kennen","example":"Du kennst die richtige Antwort.","src":"/lernwoerter/kennen.webp","width":414,"height":414,"origin":"generated-photo","review":"contextual"},
  w1_nummer: {"word":"Nummer","example":"Du hast die richtige Hausnummer gefunden.","src":"/lernwoerter/nummer.webp","width":414,"height":414,"origin":"generated-photo","review":"direct"},
  w1_schlimm: {"word":"schlimm","example":"Das ist halb so schlimm!","src":"/lernwoerter/schlimm.webp","width":414,"height":414,"origin":"generated-photo","review":"contextual"},
  w1_beginnen: {"word":"beginnen","example":"Wir beginnen jetzt gemeinsam mit der Aufgabe.","src":"/lernwoerter/beginnen.webp","width":414,"height":414,"origin":"generated-photo","review":"contextual"},
  w1_bissig: {"word":"bissig","example":"Der kleine Hund ist gar nicht bissig.","src":"/lernwoerter/bissig.webp","width":414,"height":414,"origin":"generated-photo","review":"contextual"},
  w3_schiff: {"word":"Schiff","example":"Das Schiff fährt über das Meer.","src":"/lernwoerter/schiff.webp","width":417,"height":411,"origin":"generated-photo","review":"direct"},
  w3_billig: {"word":"billig","example":"Das Heft ist billig.","src":"/lernwoerter/billig.webp","width":416,"height":411,"origin":"generated-photo","review":"direct"},
  w3_wetter: {"word":"Wetter","example":"Heute ist das Wetter schön.","src":"/lernwoerter/wetter.webp","width":417,"height":411,"origin":"generated-photo","review":"direct"},
  w3_still: {"word":"still","example":"Im Klassenzimmer ist es ganz still.","src":"/lernwoerter/still.webp","width":417,"height":412,"origin":"generated-photo","review":"direct"},
  w3_unfall: {"word":"Unfall","example":"Auf der Straße ist ein Unfall passiert.","src":"/lernwoerter/unfall.webp","width":416,"height":412,"origin":"generated-photo","review":"direct"},
  w3_mitte: {"word":"Mitte","example":"Der Ball liegt in der Mitte.","src":"/lernwoerter/mitte.webp","width":417,"height":412,"origin":"generated-photo","review":"direct"},
  w3_retten: {"word":"retten","example":"Die Feuerwehr rettet den Mann.","src":"/lernwoerter/retten.webp","width":417,"height":411,"origin":"generated-photo","review":"direct"},
  w4_schuetteln: {"word":"schütteln","example":"Der Hund schüttelt sich nach dem Regen.","src":"/lernwoerter/schuetteln.webp","width":416,"height":411,"origin":"generated-photo","review":"direct"},
  w4_hoffen: {"word":"hoffen","example":"Ich hoffe auf gutes Wetter.","src":"/lernwoerter/hoffen.webp","width":417,"height":411,"origin":"generated-photo","review":"contextual"},
  w4_muell: {"word":"Müll","example":"Der Müll gehört in die Tonne.","src":"/lernwoerter/muell.webp","width":416,"height":412,"origin":"generated-photo","review":"direct"},
  w4_stellen: {"word":"stellen","example":"Ich stelle das Glas auf den Tisch.","src":"/lernwoerter/stellen.webp","width":417,"height":412,"origin":"generated-photo","review":"direct"},
  w4_gewitter: {"word":"Gewitter","example":"Am Abend kommt ein Gewitter.","src":"/lernwoerter/gewitter.webp","width":416,"height":412,"origin":"generated-photo","review":"direct"},
  w4_sollen: {"word":"sollen","example":"Du sollst deine Hausaufgaben machen.","src":"/lernwoerter/sollen.webp","width":416,"height":411,"origin":"generated-photo","review":"contextual"},
  w4_futter: {"word":"Futter","example":"Der Hund bekommt sein Futter.","src":"/lernwoerter/futter.webp","width":417,"height":411,"origin":"generated-photo","review":"direct"},
  w5_gluecklich: {"word":"glücklich","example":"Das Kind ist glücklich.","src":"/lernwoerter/gluecklich.webp","width":416,"height":411,"origin":"generated-photo","review":"direct"},
  w5_erschrecken: {"word":"erschrecken","example":"Das laute Geräusch erschreckt mich.","src":"/lernwoerter/erschrecken.webp","width":416,"height":412,"origin":"generated-photo","review":"direct"},
  w5_packen: {"word":"packen","example":"Ich packe meinen Rucksack.","src":"/lernwoerter/packen.webp","width":417,"height":412,"origin":"generated-photo","review":"direct"},
  w5_stueck: {"word":"Stück","example":"Ich esse ein Stück Kuchen.","src":"/lernwoerter/stueck.webp","width":416,"height":412,"origin":"generated-photo","review":"direct"},
  w5_trocken: {"word":"trocken","example":"Der Boden ist trocken.","src":"/lernwoerter/trocken.webp","width":720,"height":720,"origin":"generated-photo","review":"contextual"},
  w5_gepaeck: {"word":"Gepäck","example":"Unser Gepäck steht am Bahnhof.","src":"/lernwoerter/gepaeck.webp","width":720,"height":720,"origin":"generated-photo","review":"direct"},
  w5_schmecken: {"word":"schmecken","example":"Die Suppe schmeckt gut.","src":"/lernwoerter/schmecken.webp","width":720,"height":720,"origin":"generated-photo","review":"direct"},
  w7_schmatzen: {"word":"schmatzen","example":"Ich schmatze beim Essen.","src":"/lernwoerter/schmatzen-action.webp","width":800,"height":800,"origin":"generated-photo","review":"contextual"},
  w7_putzen: {"word":"putzen","example":"Ich putze die Zähne.","src":"/lernwoerter/putzen.webp","width":414,"height":414,"origin":"generated-photo","review":"direct"},
  w7_spitzen: {"word":"spitzen","example":"Ich spitze den Bleistift.","src":"/lernwoerter/spitzen.webp","width":800,"height":800,"origin":"founder-reviewed-generation","review":"direct"},
  w7_blitz: {"word":"Blitz","example":"Ich sehe einen Blitz am Himmel.","src":"/lernwoerter/blitz.webp","width":800,"height":800,"origin":"founder-reviewed-generation","review":"direct"},
  w7_netz: {"word":"Netz","example":"Ich sehe ein Netz am Tor.","src":"/lernwoerter/netz.webp","width":800,"height":800,"origin":"founder-reviewed-generation","review":"direct"},
  w7_witzig: {"word":"witzig","example":"Ich finde den Witz witzig.","src":"/lernwoerter/witzig.webp","width":414,"height":414,"origin":"generated-photo","review":"contextual"},
  w7_nuetzlich: {"word":"nützlich","example":"Ich finde den Kalender nützlich.","src":"/lernwoerter/nuetzlich.webp","width":414,"height":414,"origin":"generated-photo","review":"contextual"},
  w8_hitze: {"word":"Hitze","example":"Ich spüre die Hitze der Sonne.","src":"/lernwoerter/hitze.webp","width":800,"height":800,"origin":"founder-reviewed-generation","review":"direct"},
  w8_sitzen: {"word":"sitzen","example":"Ich sitze auf der Bank.","src":"/lernwoerter/sitzen.webp","width":414,"height":414,"origin":"generated-photo","review":"direct"},
  w8_spitz: {"word":"spitz","example":"Ich finde den Bleistift zu spitz.","src":"/lernwoerter/spitz.webp","width":414,"height":414,"origin":"generated-photo","review":"direct"},
  w8_schatz: {"word":"Schatz","example":"Ich suche den versteckten Schatz.","src":"/lernwoerter/schatz.webp","width":800,"height":800,"origin":"founder-reviewed-generation","review":"direct"},
  w8_platz: {"word":"Platz","example":"Ich suche einen freien Platz.","src":"/lernwoerter/platz.webp","width":414,"height":414,"origin":"generated-photo","review":"direct"},
  w8_schwitzen: {"word":"schwitzen","example":"Ich schwitze beim Sport.","src":"/lernwoerter/schwitzen.webp","width":414,"height":414,"origin":"generated-photo","review":"direct"},
  w8_schmutzig: {"word":"schmutzig","example":"Ich finde die Schuhe schmutzig.","src":"/lernwoerter/schmutzig.webp","width":414,"height":414,"origin":"generated-photo","review":"direct"},
  w9_tief: {"word":"tief","example":"Ich finde das Wasser zu tief.","src":"/lernwoerter/tief.webp","width":417,"height":411,"origin":"generated-photo","review":"direct"},
  w9_biene: {"word":"Biene","example":"Ich beobachte eine Biene auf der Blume.","src":"/lernwoerter/biene.webp","width":800,"height":800,"origin":"founder-reviewed-generation","review":"direct"},
  w9_ziehen: {"word":"ziehen","example":"Ich ziehe den Wagen.","src":"/lernwoerter/ziehen.webp","width":416,"height":411,"origin":"generated-photo","review":"direct"},
  w9_tier: {"word":"Tier","example":"Ich sehe ein Tier auf der Wiese.","src":"/lernwoerter/tier.webp","width":417,"height":411,"origin":"generated-photo","review":"direct"},
  w9_riesig: {"word":"riesig","example":"Ich finde den Baum riesig.","src":"/lernwoerter/riesig.webp","width":417,"height":412,"origin":"generated-photo","review":"direct"},
  w9_spazieren: {"word":"spazieren","example":"Ich gehe im Park spazieren.","src":"/lernwoerter/spazieren.webp","width":800,"height":800,"origin":"founder-reviewed-generation","review":"direct"},
  w9_telefonieren: {"word":"telefonieren","example":"Ich telefoniere mit Oma.","src":"/lernwoerter/telefonieren.webp","width":800,"height":800,"origin":"founder-reviewed-generation","review":"direct"},
};

export const BISSIG_POSITIVE: LernwortImage = {
  word: 'bissig', example: 'Ich gehe vorsichtig an dem bissigen Hund vorbei.',
  src: '/lernwoerter/bissig-positive.webp', width: 800, height: 800,
  origin: 'generated-photo', review: 'contextual',
};

export function getLernwortImage(word: Pick<LernwortItem, 'id' | 'cleanWord'>, contextSentence?: string): LernwortImage | undefined {
  const visual = LERNWORT_IMAGES[word.id];
  // Guard against a custom/edited word reusing an existing ID.
  if (visual?.word.normalize('NFC') !== word.cleanWord.normalize('NFC')) return undefined;
  // Retain original friendly-dog image for explicitly negated example sentences.
  if (word.id === 'w1_bissig' && contextSentence !== undefined &&
      !/\bnicht\s+(?:bissig\b|_+)/i.test(contextSentence)) return BISSIG_POSITIVE;
  return visual;
}

