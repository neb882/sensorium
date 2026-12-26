// Internal hallucination (FX-91), a page prototype (HK-02): a waking dream behind closed eyes. The whole frame is one lit
// place that could be real, with somebody in it who is not there, one thing in it that is not right, and after a few
// seconds the viewer is somewhere else. Effect Index entry: internal hallucination (docs/EFFECTS.md links it), which this
// describes in our own words. It is built to the owner's word of 2026-12-24 and to the descriptions docs/work-orders/FX-91
// links; every figure here is guessed, and nobody has rated it.
//
// What is drawn, from the frame's info alone (`spell`, the number of this closing of the eyes, `shutFor`, the seconds since
// they were shut, and `scene`, the frame that came in), so that the same frame gives the same pixels in any order:
// - A spell is a row of stretches, each in one place (`stretchOf`). Stretch 1 begins 2 to 3 seconds after the eyes shut, and
//   another every 6 to 9 seconds after it (`changeAt`); a change takes CHANGE seconds.
// - The place of a stretch (`placeOf`) is one of PLACES, photographs in web/scenes/dream/ (web/scenes/SOURCES.md), or the
//   viewer's own scene: the first stretch of spell 0 and of the button's first press, and now and then of a later spell.
//   No stretch has the place of the one before it.
// - Somebody (`personOf` here), seen whole on the floor of the place, standing or walking through, or in the living room seated: a
//   picture of a three-dimensional figure in the light of the place (lib/people.js, FX-93), two times in three an ordinary man or
//   woman and otherwise the same in deep shade, with no face. A person may be carried over a change: they stay where they stand
//   while the place round them changes. Until their picture has come they are not there. Where it has failed for good a drawn dark figure (apparitions.js) stands in, and
//   for one who would sit nobody does. Carried over a change they are lit by both places, mixed by how far it has gone.
// - One thing not right (`wrongOf`): the place the other way round, a thing in it there twice, one part far too large, or the
//   light from the other side. At times a page hangs in the place, with writing that is no writing and is new every spell.
// - Now and then an ordinary thing that does not belong there (FX-99, `things`, `thingOf`): a chair, a pair of rubber boots, a potted plant or a rat, on the
//   floor of the place, in its light and with its own shadow (lib/things.js). It comes and goes with the place. It is on one of the place's own
//   `spots`, wholly in the frame and clear of whoever is there, or there is none.
// - The view (`viewOf`) wanders closer and to one side, slowly.
// - The light: each source is brought to a mean of about LIGHT by one factor on its own numbers, so that its colours and its
//   detail keep their share of the light, with a warmer white, as of a lamp in the evening. Nothing is blurred or greyed.
// - A change starts at the sides and goes part by part, first where the two places are alike in brightness.
//
// The photographs are fetched at the first frame that has a `scene` and kept in the module. A stretch whose photograph is not
// there when it would begin stays in the place before it, for all of that stretch, so that nothing is cut in; `ready()`
// waits for them, for a render that is not live. One that fails leaves the viewer's own scene and says nothing.
import { HASH_GLSL } from '../lib/hash-glsl.js';
import { grainHash } from '../lib/hash.js';
import { buildOf, eyeLineOf, PERSON, personUniforms, strideOf, shapeTexels, SHAPE_W, SHAPE_H, LEG, TURNED } from './apparitions.js';
import { MARKS_GLSL, SHEET_EDGE_GLSL, SHEET_PAPER_GLSL } from '../lib/paper-glsl.js';
import { WHO, SEATED, TALL, TOLD, told, lightRound, SHEETS, createPeople, sheetName, reachOf, has, want, lateShare, EXPOSURE, ready as readyPeople, letGo } from '../lib/people.js';
import { THINGS, createThings } from '../lib/things.js';

export const prototype = true;

const K = 91; // the hash's own number for this effect
const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
const smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
/** For the tests: how many numbers have been drawn from the hash, which is what the choosing costs. */
export const work = { hashes: 0 };
const hashOf = (seed, spell, n, f) => {
  work.hashes += 1;
  return grainHash(spell, n, f, seed, K) / 2 ** 32;
};

/** The seconds a change of place takes. */
export const CHANGE = 2;
/**
 * Three other ways from one place to the next, on trial (DR-25, guessed), each a parameter that is 0 in every draft, and the seconds each takes: by things
 * (`by_things`, `mapOf`), by the view past something near and dark (`by_view`), and by a bare stretch the two places share (`by_one`). In a blink's own
 * spell the lids are shut too briefly for them: they were drawn with the button held.
 */
export const WAYS = { by_things: 5, by_view: 3, by_one: 4 };
/** Which of them the values ask for, or null for the change as it is. */
export const wayOf = (values) => Object.keys(WAYS).find((way) => values[way] > 0) ?? null;
/** The spells of the visitor's button are numbered from here (lib/render.js, PRESSED), so that none is a blink's. */
const PRESSED = 1000000;
/** The mean light a source is brought to, in levels of 255. */
export const LIGHT = 74;

const WIDTH = 896;
const HEIGHT = 504;

/**
 * The places. `floor` is where somebody can stand, boxes [from u, to u, from v, to v, size at the first v, at the last]: u and
 * v are parts of the photograph's width and height, the feet are at v, and the size is the person's height in parts of the
 * photograph's. `seat` is where one can sit so that the face is not seen from the front: [u of the hips, v of the feet, the height from
 * the floor to the crown, the way they face]. `walk` is a way across, [v, size, from u, to u], and somebody goes on past its end until they are out of the frame. `part` is what may be far too large, [u, v, how far
 * round it the place gives way, in heights]. `twice` is a thing that may be there twice: its middle, its half width and height,
 * the middle of the second one and how softly its rim is mixed in; a place with nothing that can be copied cleanly has none. `spots` are where a thing may stand (FX-99),
 * [u, v, the height of a man there], chosen by looking so that it is on the floor and stays in the frame however the view wanders; the kitchen, the waiting room and the shop show no floor so far up.
 * The sizes keep the eyes of all who stand or walk in a place on about one line (FX-93), but on the stairs, where they are on two floors; and one who sits is as large as somebody standing there would be.
 * No place is ever folded back on itself: the owner has ruled a mirrored scene out. `page` is where a page hangs: a corner and its two sides.
 */
export const PLACES = [
  { name: 'living-room', floor: [[0.2, 0.3, 0.76, 0.84, 0.585, 0.67]], seat: [0.765, 0.975, 0.6, -1], spots: [[0.31, 0.855, 0.68], [0.27, 0.745, 0.57]], part: [0.47, 0.34, 0.42], page: [[0.6, 0.2], [0.13, -0.012], [0, 0.24]] },
  { name: 'corridor', floor: [[0.38, 0.4, 0.7, 0.76, 0.365, 0.43], [0.38, 0.46, 0.9, 0.97, 0.58, 0.655]], spots: [[0.45, 0.83, 0.505], [0.425, 0.75, 0.42]], part: [0.4, 0.62, 0.34], page: [[0.68, 0.28], [0.12, -0.03], [0, 0.3]] },
  { name: 'stairs', floor: [[0.2, 0.3, 0.72, 0.8, 0.5, 0.58], [0.64, 0.7, 0.93, 0.97, 0.6, 0.64]], spots: [[0.17, 0.86, 0.62], [0.29, 0.755, 0.54]], part: [0.61, 0.57, 0.36], page: [[0.68, 0.2], [0.1, 0.01], [0, 0.22]] },
  { name: 'kitchen', floor: [[0.72, 0.82, 0.93, 0.98, 0.76, 0.82]], part: [0.6, 0.7, 0.5], page: [[0.27, 0.14], [0.1, 0.004], [0, 0.24]] },
  { name: 'waiting-room', floor: [[0.12, 0.2, 0.95, 0.99, 0.74, 0.8], [0.83, 0.89, 0.95, 0.99, 0.74, 0.8]], walk: [1.0, 0.82, -0.15, 1.15], part: [0.61, 0.72, 0.42], twice: [[0.533, 0.08], [0.1005, 0.221], [0.305, 0.08], 0.003], page: [[0.16, 0.12], [0.13, 0], [0, 0.3]] },
  { name: 'street', floor: [[0.1, 0.2, 0.76, 0.8, 0.19, 0.24], [0.35, 0.6, 0.84, 0.92, 0.28, 0.37]], walk: [0.88, 0.33, -0.1, 1.1], spots: [[0.6, 0.84, 0.28], [0.36, 0.83, 0.27]], part: [0.225, 0.4, 0.36] },
  { name: 'shop', floor: [[0.1, 0.36, 0.94, 0.98, 0.76, 0.8]], walk: [0.97, 0.8, -0.15, 1.15], part: [0.62, 0.62, 0.5], twice: [[0.491, 0.6], [0.0585, 0.118], [0.24, 0.8], 0.004], page: [[0.41, 0.1], [0.11, 0], [0, 0.22]] },
  { name: 'car-park', floor: [[0.3, 0.7, 0.62, 0.68, 0.22, 0.284], [0.24, 0.72, 0.8, 0.9, 0.413, 0.52]], walk: [0.78, 0.4, -0.12, 1.12], spots: [[0.5, 0.79, 0.4], [0.37, 0.72, 0.327]], part: [0.88, 0.45, 0.4], twice: [[0.87, 0.3], [0.036, 0.4], [0.655, 0.3], 0.003], page: [[0.055, 0.3], [0.075, 0], [0, 0.18]] },
];

/** The viewer's own scene as a place, whose floor nobody has marked. Somebody there is as tall as the people of the open eyes (`ownSpot`), who are near
 *  and have their feet under the frame. Of `floor` only the way across counts, and nothing of `walk` but that there is one. */
export const OWN = {
  name: 'own', floor: [[0.2, 0.36, 0.84, 0.94, 0.536, 0.644], [0.64, 0.8, 0.84, 0.94, 0.536, 0.644]], walk: [0.92, 0.622, -0.15, 1.15],
  part: null,
};

/** How light each photograph is, 32 by 18 cells from the top left, each a digit of 36 for its level, by its name in PLACES: read off the photographs, for `headTold`. */
const LIGHTS = {
  'living-room': '5689behloqrrssttssrqomkhedcba87668acebceinqtuvvvutrpmljhfedba98768cfjgggilopqmrsssrpnlkigedcb98769dgqvutpqssudostuspnlkigfecba8779dhqxyyuvzyxgrxvvrpnlkigfedca9879ehqwxxuuyyxktwusqpomljigfecb9879ehqwxxuuyxxowvsolmonmljihfeca979ehqwxsrrxxviqusqmmnmmlkjihfdba79ehqtokjnouvfprsuqonmmlkjihgecb79ehqtlhknntvemojfhhiiiijjihgfdc79dhqtjjmnlrtlkeb7aeb957779abedd79dhnsjooqvutf9c976e96367db7578989chd9mqolnqqkhghgeba748gfc63477a9bg96florxyxsssohcedcbbfd6843668b9d55mtstwywsrrpnk88aaaa97423558cdc45msstvvtqppnmlb5567775323559bfb35nsrsuvlnlmmkh95433432222448beh65mrssttknhffbfeb84332222222',
  'corridor': 'b4ltvwxsyylb899aa9876678ejjdca8jb5mtuvwqyyua99gpm8878aciospohfcmb4mtuuvpxyyg9acca978dhhhpsrrmjfnc4mtuutnwwyo9bkja89foqppqutsokfoc4ntuutmvvwe6bi978mnrsnmruurmicoc4ntuuslvtvgbia8dlrossmlsuurmgbpd4ntvuskutunkghlmotputnmtuurnhbpc4nuvvskvturnrrsrsvsvupotutroicpc5ouvvskvtusqttsrsvsvuoostsrnicpc4ouvvsjvtuqnrsrqrusuuopssrpnjdqc5ouuusjustojnonnpsrttoorrqnljeqb5ntuusiussmfaddhmpqrronqqomkieqb4nsttsitrqlid9adjnoppmloomkifdpb4mrssqirqolheb8afkmmonklmkifbcpa4lqrrphpolhheca7cgkjkmikkigdbboa4joppngnmjeiccb98cgggjhihgeaaan94imnnlfljfdhcba989dedgfgedca9am84gkkkjdigbaic99987abbccdcca999k',
  'stairs': 'iiijjjedeefdcaaa66abefffffcfhjkliiiiicddegecbbba48aa77789adghjklhhihbddegfddccc84cconcaabcfgijklhhhacddffcebcdc48eeyzxoedeghikklhgacddfgcecccc84dekzzyxsigghjkkkg9bddefdddcccb47fenxwwvurihhjkklcbdddfebdbbcc749efnsssttrmhijkkkbdddeebcaaabb55cfhmnoprrroiijkkldddeecddbbbdb8bggoxxzropqojkllllddeeca999aa428hihsyxzrmnppmmnmmlddedbdcbaaaacfjjfqxwzpkmopooolllded99889aabbdfhhdltvylhjmoonkfijddb9b9889889efffd9gloefhjljgcaikdbabaabbbbbcefedca9caaadigaadijjc8966567899aefedb99779a9abcfhiij9bcaa9998767efeca896569cegffghhiaaaaaaaaaaaaffec889a9989egeefghi745457899aabfedb69eijebabdddefhi',
  'kitchen': 'oqtsrlpjggfeeeddnpqprrtrrpsttsrmprusrlqifbegilgenonnqrtqrszzzzzoqrurqmqifbdgilhflmnopqsqrtzzzzyqqrsqpmpjfadghlgfeghijkmoquzzzzwrrrqpnmojfacghkgffijkjlnnquzzzyusqrpnmmnje9bgfkgfehijkmnoptxyyyurmllkkllke8bfdjfe9ad9cgknoppqqrrqmjkjikkle7aecked6589acinmoppqqqmnhghijilc69cbid8211222glmoppppnigggffihma5799h7a423346illooonmjf3bkigfhm97788edgdaaa9cikmnnmkigeelspnihl95656edh5568efgknmljigfdiqpmpnhl85546fcg3343aegjmljigfebkhouwrgk85546fbf8664befgjjigfed9nsvwws9ia5656d9dabcbdgehggfedcb8mrvvwt8db7546c8cbaacggbbcccccba6fpuvwvcbbbbbaabbbccdnmeca9988864bilrwuhbbbccdeeffeeeqyxrhba98654',
  'waiting-room': 'cnopokmopppolg88899anrrqpmiioqjcclnonkmooponlha99acbnqqqonkkoqidckmnnklnnonnli9cdeeampppomllopidbjkmlkklmmmmliadeeedlooonmkloohdbijkkjjkkllkkhddabcajnnmlkjknnhdbhijjiiijjjjihbccddejllkkjijmmgdbghiihhhhhiihhhhiiiijjjjiihiklfdbgghhggggggghhhhhhhiiihhhgghjkedbfggggfggggggghhhggghhhhggghiiedbfgggggffffgggggghhhhgfffegghhedbfgggge777bgd777ehhhhgb887gghhedcefggdc6669fb788bcfged9778eeggedcfffecebacaefcbeaaccde8ccbeefgedcfgggb88998cb9a9989a9c7898bdggeecfgfecc9bb9ddbcba8abad7888bcfgfecfgfa9b7533564344343463333568efdcfggb643455675576677799889999a98dghf99abbcccccccddddddddddddcccc',
  'street': '9lmkkkjjjkkjjjiihhhgffeeqomkjihbadlmlklmlggejmmllkkjjiiiutmjjkl8ah9hkdnonkehkpooonnnnnlklsllgbo87q8egfoompjgjnrrrrssrqonlned68faej6ohdghomljjiqtuwxwusrpinhdcc8jdfehhkcjiihmkhkvyzypquuqjhicklajelbjiihjhieomeiuzzqlopqjgckfkk6ccjbiknklheclgghnzyokogghkjnhid477edehoknmjfie88anlgkhchlihhfea5d57acfjhooffhcda9997ahglooklf987e78baccacmgdiibcabb86aca88877657e66aa9a9998cfkhdehe8ckia67555457aacfefikhjb24addgigebbclnkgb76557jlnqssngc88bdefhjhhfdbcglmigdc86oppniddbbbccdefhhggfdddccehgedcabccbbbbbbbccdddeffffedddddcddcba78999aaaabbbbbccddddddddfeccba975788899aabbbbbbcccccbbbbaaa99876',
  'shop': '789g4555677jhjjjjjjjnpkqplilkkib889g5567899kijjjkjjkmjkrqoqsrplg9aah6667899kiklmlkllmlprrkhlnoj29aci7667899lloonomnonmnrrkkljda49aah7666789llpnmnmmmomostjbffcbb9bch86768a9knponlknmqlnusiglgieeaabi7676c89jookmmnoorlooohaeehfebcek6566bc9kpqluqokmonnjqgbbffdccdei6556ab9jrqonoomjpkjnrhgb9dbcedeg5556787krpjfgnrnpkkmklneb645ffeg5456666jkpiiikfhlnmlniiec758eecf679acccjlplppossrqpssged8748bb9f4445556jmmkmmloolkjjlhhdec67cc9d589addfikh9999999a977adheb86656c7567abdhee96344643343cbfdaaa69adghiijkkied66666554443bdfbbcdbcdefggghhhhhgghggfgggfddedcbccbabccddccddfdeifhhiihihhhhgggffee',
  'car-park': '7befffbabdddeffffffgffcbdeedbca97beddda8bfffehhhhgedccbabbcba988cfifffdbcheccdddbcbccc879ba97977dehgghedfoqpnpqoqrprsrhglnlfehdddgjiiidbcuwvuvwuwwuwwvc9ghga8e9a3chhhkl55ccdeikjllkklk95mombadab5chhgik68jlnooqrrqqomkd4surb9ngeceiiijd26dafgiopoigecgi5inidampldfiiijf3dkbhiiiqmjiecjj6fvldaqtnemqqppd5iqgigeihieijjmifhhmkihih5lqqqqc4hld9agheef98begfadimkb9c1kqqqp92234556778875434456gmj9997gllmnb79abdiieffehhba8768gjh887ccbffa9aaachgha9abbih75555488678eggdbbbbbcejkdccbbbfgh9766666898iedddcbaaalekbbbaa88idh766565556aabbbccbcmgnedeedcbbcmek98787777989abbcdjmgoefeceddbbhmgmb987688',
};
/** The same for the darkest quarter of each cell: bare trees with bright sky between them are light on the whole and dark behind a head. */
const DARKS = {
  'living-room': '5578aaclnpqqrrssrqponligdcba9876579bdabdgknquuvvurpomkjhfdcba97667behdefhknoqapsssqpmljhfedca98768cekplklnpqt8lpsuspmljhgfdcb98768cfmwyymozxw9pwvvqonljigfedba8768dfnvwxmnyyxbpvrqppomljhgfdca9879dfnvwwnnyxwevvrnllnmmljigfdba879dgnvwpmlxxs9nqpnllnmmlkjigfdb979dgosdbajhpu8mkotponmllkjihfecb79bgmtbaahdou8jhe8caaaajjjihgedc79bgmta9dhbmobdc959a953766654ddc39bgjrbihnusr735433984366883267778af66bmkhjmkbccefd76325fea42266989f566ffpwxwrssm96ccca9993422664b78457srsvyvrrrpmb66899952322554ba8459rrsuuspponml54455662312558be434jqqrtubmlmmlb54432332212238bdg44lprrssbm6dd9eda43322221222',
  corridor: '648suwxfyy87788999866577ahhba97j649suvv9xyp8899a988778afnqnmedbl64asuuu7xyy999a888769fefosrqkidn64bsuut6wwya9ab9777bkpnnpttsmido74bsuus6vvw6679666gjpqmlquuqkgco74dsuts5uuv669866hqnqrlkquuqkfbp84dsuus5utuca89ghkrossmlsutqmfbp64euvur5ustmcqpqoqvsutontttrngbp64euvvr5ustokrsrppvrutnnstsqmgbp74duvvr5ustifrrqoqtrutnnssrpmhcp74dtuur5ussdaklmlorqssnnrrpmlhcp74dtuur5tsrfb8bcflppqrmmppnkjhcp64dsttr5srpjfb79bhmnoplknnljhecp64crssq4rqnigda78dillnmjkljheabo64bqrqp4pokefdb96aejjjlhjjhfaaao64aopon4mlh9fbaa86cfffighffd999n548mnml4kia9gba9876cdcfefddb998l547jkji4hf88fa888769bacbcbaa988k',
  stairs: 'iiijji55ddfbaa9932a9efffeebfhjkliiiih35defbbbaa733a8677899cfhjklhhig24ddfcbcbbb33cbba99aabeghjklhhg25ddffadbbbb42ddzzxdccdfgijkkhg28dddgabbbbb339eezzywpffghikkkg26dddfaababba32eeewvvvtphhhjkkk26dddeb9b99aa333beerrrtsrihhjjkk6ddded9987899335cghmnoqrqmhijkkkddddda8c9788547e9mxuznnoqojjkklldddda987778112df9pyuzllnpolmmmlldde98cba7777ccij8mwqzkjlnooonllldeb87666688bdegg98rozhhjlonm43hidd9796565665eefec56aabehjlj478ikd986aaaaaaaaefedb9589889h6479ijj986565566656eeeca9977888779fghii87baa9765544eeec9884357ccfeeghhi6589aa9999aaeedb77899977dfeefghi5444444449aaeed8568ccaa98accefgh',
  kitchen: 'npsrqjoheeeddccblopnqrsqqmoppomkoqtrqjnacbcggigblolkqrsqrqzzzzzmpqtrqjn9cabggigeimnmpqrpqqzzzzxpqqspojl8baaggigecghiijlnqqzzzztrqqqonjk7b9aggggedijkjlmmpqzzzysrqqnmlji6a89fffgedgijklmmppxyyxsrmkkkjii6988dddfd49435eimoppqqqrpliiiiih7768ccced1111119knoppqqpjmgfgghg9658aadb51111112iioopppnh8fffffff55678c23111111ehiooonlie258eeefg5577662ba98111ehlnnljhgc29snkfef556559292112abchmmkjhgfc7plhidde555459233333badglkjhgfe9ieguwdce5554582c3444bacfiihgedd7frvvwn3d555558298bccc8bgggfedcb6fovvws4a8333581ba888c79999bcbb85cmuvwu8aaaaa756abcccebbba98766348d6avt8aaabbcdeeebbdfyxfca987654',
  'waiting-room': '8mopnjlopppnkc566665prrqolhgnqdc7lnonkmnooonlh777788kqqpomjiopdc7jlnmklmnnnmli678998hpponmkjopdd7ikmljklmmmlki688788eoonmlkjnodd7hjkkijjkkkkjh666655bmmmlkjjnndd7hijihhiiijjih677776jkkkjjiilmcd7ghihggghhhhhhhhhiiijjjiihhhklcd7gghgggggggggghhhhhhhhhhhgggjjcd8gggggfgggggggggggggggggggggiicd8gggggffgggggghhggggggf997gghhcdbgggggf5655g7666efgggf6565ggghcdbfggf634544c455557ggc63444e6ggcdcdgfd2ea9b23f98c2388ac2a99c8fgddc9gff233332a2343224322134243ggde8cgfeac9ba178bb9129b34133244efee8dgf95823312232311322312224458eb8dgf92323322532422433433544577659eg966777788889899999999aaaaaaaa',
  street: '5llkjjjjjjjijihhgggffeddmlghhhh635mmlklll9a7fllkkkjjihghqpggijj53767f5momc49eooonnmmmmlkjodj95a43m4777onem54ahqqqqrqqpomlj7743a467485586ha6987lttvxvtrqo8e65573957666668876b75avxzydiutq77a7bd497a77899a776c957qzzi8bga887cbcb364888acef9869767azze7977acbdbc93558a8beghba696569ba8796aeb9b8743634789bafc95956677756b7eihab7434645878986b55865555544344566555464347676543487a538g9249854433333424599bef9d1112adfggd411gjca732133efhmrsj58558cdegiggdb8aagkgfba64monhb8aaaabbcdefgffedccbbadeddca99aaaaaabbbbcccddeeedccdcccbba9867889999aaaaabbbbccccccbcdbba987567888999aaaaaabbbbaaaaaa9988765',
  shop: '788934555666hiiijjjiloappc9abda6778945667898hjjjjijjj9cqqlprrpjf999a45667898hjjkjjjjkanrr97fjm6199ad45666998ionlmklnmeirr5gig642899a45656888iomlkjjinejss66b966589ab45657888lomkigkkpdjts8bg7fce899a45558787nnihklmnqdked2213gedabci35558987opgskk87fac5g3213fccbcde35557877qq957d86g9cch6511d7bdcdd34446667qn666eldfbda9bi54111dddb34545666jl8869aaea7444544127ccab33445557ih8aeddjhihon4433227a77a33444556kd8887bb9998a7958646a87934454457f72234444232156766835449522233adda3334434233245965454458bdeeeeebca4334444233257864569bbcceeeeefffgeffcbccccba8222478aabbcc88ddcabffgghhhhghggggffeed',
  'car-park': '79eeeea9acccddeededdddbacddcab9869dddc879dccdeeeedcaaa9899aa998869dddc867da99abaaa9888877888677689eeee867gjgfhhfkpjpqn86fid7697735efee656pvuqutqvurvvs868aa7587723hhgg5229889chfghgffe43acf8688835ggfg622hiklmpqqqpmjh33kql75b9778hiii422a2367fhd7644655bebb9bfe49iiii522h249a9nddc66a437rdb9eql3fqrqp244p8b76aba66hhlee76hea9a813qqqp234f757acaa85445ee679lj66511pqqn222223333455433222334lj33326bddm55678bcccccbba8865556jb556baaa987999aa99878999854434444444cba988888999a9876677775444344444ccbbbba989a9a999887687656545444599aabbaabdbcbdddcbbaaba8776766668659aabccccfeedbdccbbcddb9875467',
};
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const cellOf = (name, u, v, of = LIGHTS) => linear(parseInt(of[name][clamp(Math.floor(18 * v), 0, 17) * 32 + clamp(Math.floor(32 * u), 0, 31)], 36) / 35);

/** Whether the head of person `who`, `size` tall with the feet at (u, v) of a photograph, is told from what is behind it. */
export function headTold(name, who, ordinary, u, v, size) {
  const head = v - 0.94 * size;
  const there = lightRound((i, j) => cellOf(name, u + (i * HEIGHT) / WIDTH, head + j));
  const by = (of) => told(who, ordinary, there, [-0.03, 0, 0.03].reduce((sum, across) => sum + cellOf(name, u + across, head, of) / 3, 0));
  // Lighter than all that is behind it, or darker than all of it: by half as much again as TOLD on the whole, since the cells are coarse.
  return by(LIGHTS) >= 1.5 * TOLD || (by(LIGHTS) <= -1.5 * TOLD && by(DARKS) <= -TOLD);
}

/** What is not right: nothing, the other way round, a thing there twice, a part too large, the light from the other side. */
export const WRONGS = ['none', 'mirrored', 'twice', 'large', 'light'];

// ---- when and where ----

/**
 * When change `n` (from 1) of a spell begins, in seconds since the eyes were shut: 0 for the first stretch. Every 7.5 seconds after
 * the first, each up to 0.75 to either side by its own hash, so that a time is had without the ones before it: the button may
 * be held for hours.
 */
export function changeAt(seed, spell, n) {
  if (n < 1) return 0;
  return 2.5 + 7.5 * (n - 1) + (hashOf(seed, spell, n, 1) - 0.5) * (n === 1 ? 1 : 1.5);
}

/** The stretch that has begun last at `shutFor` seconds. */
export function stretchAt(seed, spell, shutFor) {
  let n = Math.max(Math.floor((shutFor - 2.5) / 7.5), 0);
  while (changeAt(seed, spell, n + 1) <= shutFor) n += 1;
  return n;
}

/**
 * Number `k` of a row of `places` without an end, shuffled anew for each length of the list: each length holds each place once,
 * and no place is the same as either of the two before it. `drawn(b, i)` is the hash's number for place `i` of length `b`, and
 * `before` the two places the row follows, or none. Only two lengths are shuffled, however far on `k` is.
 */
function inRow(places, k, drawn, before = []) {
  const count = places.length;
  const shuffled = (b) => {
    const row = [...places];
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(drawn(b, i) * (i + 1));
      [row[i], row[j]] = [row[j], row[i]];
    }
    return row;
  };
  const b = Math.floor(k / count);
  const row = shuffled(b);
  // The swaps are within the first five, so that the last two of a length are had without the lengths before it.
  const last = b > 0 ? shuffled(b - 1).slice(count - 2) : before;
  const first = [0, 1, 2, 3].find((i) => !last.includes(row[i]));
  [row[0], row[first]] = [row[first], row[0]];
  if (row[1] === last.at(-1)) [row[1], row[2]] = [row[2], row[1]];
  return row[k - b * count];
}

const ALL = PLACES.map((_, i) => i);

/** Whether a spell starts in the viewer's own scene: spell 0 and the first press do, and one in five of the others, never two in a row. */
function startsAtHome(seed, spell) {
  if (spell % PRESSED === 0) return true;
  if ((spell - 1) % PRESSED === 0) return false;
  return hashOf(seed, spell, 0, 3) < 0.2 && !startsAtHome(seed, spell - 1);
}

const placed = new Map(); // the places last worked out, by seed, spell and stretch: one frame asks for each several times

/** The place of stretch `n` of a spell: a number in PLACES, or -1 for the viewer's own scene. */
export function placeOf(seed, spell, n) {
  const key = `${seed} ${spell} ${n}`;
  if (!placed.has(key)) {
    if (placed.size > 100) placed.clear();
    placed.set(key, chosenPlace(seed, spell, n));
  }
  return placed.get(key);
}

function chosenPlace(seed, spell, n) {
  if (n === 0 && startsAtHome(seed, spell)) return -1;
  if (n <= 1) return inRow(ALL, 2 * spell + n, (b, i) => hashOf(seed, b, i, 2));
  // With the button held, a row of the spell's own: every place but the one the next spell starts in.
  const next = placeOf(seed, spell + 1, 0);
  return inRow(ALL.filter((i) => i !== next), n - 2, (b, i) => hashOf(seed, spell, 16 * b + i, 4), [placeOf(seed, spell, 0), placeOf(seed, spell, 1)]);
}

const placeAt = (i) => (i < 0 ? OWN : PLACES[i]);

/** What is not right in stretch `n`. In the viewer's own scene there is always one thing. */
export function wrongOf(seed, spell, n) {
  const i = placeOf(seed, spell, n);
  const u = hashOf(seed, spell, n, 5);
  // Something is there twice only where a thing is known that can be.
  const can = WRONGS.slice(1).filter((wrong) => wrong !== 'twice' || placeAt(i).twice);
  if (i < 0) return can[Math.floor(can.length * u)];
  return u < 0.25 ? 'none' : can[Math.floor((can.length * (u - 0.25)) / 0.75)];
}

/** How solid they are (guessed, FX-93). */
const BODY = 1;
const PEOPLE = WHO.map((_, i) => i);

/** The places on the floor weighed for somebody, one after another, until their head is told from what is behind it. */
const TRIES = 12;

/** Who comes with stretch `n`, before anybody is carried over: null for nobody, as where no place on the floor would show their head. `from` is the stretch they came with. */
export function personOf(seed, spell, n) {
  const u = (f) => hashOf(seed, spell, n, f);
  const i = placeOf(seed, spell, n);
  const place = placeAt(i);
  if (i >= 0 && u(10) > 0.8) return null;
  const doing = u(11);
  // Which of the six: a row of the spell's own without an end, so that nobody comes again within the two stretches after theirs.
  const who = inRow(PEOPLE, n, (b, k) => hashOf(seed, spell, 16 * b + k, 51));
  const sits = Boolean(place.seat) && SEATED.includes(who) && u(52) < 0.85;
  const ordinary = u(50) < 0.71; // two in three of those who are seen, since a dark head in ordinary light is lost more often than one in shade
  const shows = (across, v, size) => i < 0 || headTold(place.name, who, ordinary, across, v, size * TALL[who]);
  // One who walks is told from what is behind them over most of the way.
  const way = place.walk && [0.15, 0.3, 0.45, 0.6, 0.75, 0.9].filter((across) => shows(across, place.walk[0], place.walk[1])).length >= 4;
  const act = sits ? 'sits' : way && doing < 0.35 ? 'walks' : doing < 0.7 ? 'looks away' : 'stands';
  let spot = null;
  for (let k = 0; k < TRIES && !spot; k++) {
    const [floor, across, deep] = k === 0 ? [15, 16, 17].map(u) : [0, 1, 2].map((f) => u(60 + 3 * k + f));
    const [a, b, top, low, small, large] = place.floor[Math.floor(floor * place.floor.length)];
    if (['sits', 'walks'].includes(act) || shows(a + (b - a) * across, top + (low - top) * deep, small + (large - small) * deep)) spot = { floor: Math.floor(floor * place.floor.length), across, deep };
  }
  if (!spot) return null;
  return {
    from: n, act,
    ordinary, who,
    build: Math.min(Math.floor(3 * u(12)), 2), // of the drawn figure that stands in until their picture has come
    facing: u(13) < 0.5 ? -1 : 1,
    turned: act === 'looks away' || u(14) < 0.6,
    ...spot,
    along: 0.25 * u(18), breath: [3.6 + 2 * u(19), 7 + 4 * u(20), 6.2831853 * u(21)], phase: u(22), when: 0.6 + 1.6 * u(23),
    solid: 0.92, carries: act !== 'sits' && u(25) < 0.55,
  };
}

// ---- the things ----

/** The things, and in which places each may stand: where it does not belong, so none that is at home there, and the rat only where it can be made out: elsewhere it is a smudge. */
export const STRAYS = [
  { name: 'chair', views: ['chair-behind', 'chair-turned'], places: ['corridor', 'street', 'car-park'] },
  { name: 'boots', views: ['boots'], places: ['living-room', 'corridor', 'stairs', 'street', 'car-park'] },
  { name: 'plant', views: ['plant'], places: ['corridor', 'stairs', 'street', 'car-park'] },
  { name: 'rat', views: ['rat'], places: ['living-room', 'stairs'] },
];
/** The height of the man the sizes of the spots are given by, in metres. */
const MAN_TALL = 1.75;
/** How long a stretch may be on show, with both its changes, and how often in it a thing is looked at for whether it is clear, in seconds. */
const LONGEST = 11.5;
const LOOKS = 1.15;
/** One in so many of the stretches whose place has a spot has it free: the share is made up by it, so that of all of those `things` have one. */
const CLEAR = 1.22;

// ---- the view ----

/** How far down the frame the head of somebody is held in a frame too low for the whole photograph: clear of the view's wandering. */
const HEAD = 0.16;

/** The part of a source seen in a frame of `width` by `height`: its middle and size in parts of the source. A photograph covers the
 *  frame. It is cropped round the person where the frame is upright, and with their head in it where the frame is low. */
export function windowOf(i, person, width, height) {
  if (i < 0) return { u: 0.5, v: 0.5, wide: 1, high: 1 };
  const scale = Math.max(width / WIDTH, height / HEIGHT);
  const wide = width / (WIDTH * scale);
  const high = height / (HEIGHT * scale);
  let u = 0.5;
  if (person && wide < 0.9) {
    if (person.act === 'sits') u = PLACES[i].seat[0];
    else if (person.act !== 'walks') {
      const [a, b] = PLACES[i].floor[person.floor];
      u = a + (b - a) * person.across;
    }
  }
  let v = 0.5;
  if (person && high < 0.9) {
    const { seat } = PLACES[i];
    const [a, b, small, large] = person.act === 'sits' ? [seat[1], seat[1], seat[2], seat[2]] : person.act === 'walks' ? [PLACES[i].walk[0], PLACES[i].walk[0], PLACES[i].walk[1], PLACES[i].walk[1]] : PLACES[i].floor[person.floor].slice(2);
    const top = a + (b - a) * person.deep - (small + (large - small) * person.deep);
    v = Math.min(0.5, top + (0.5 - HEAD) * high); // no lower than the middle, and up as far as the head asks
  }
  return { u: clamp(u, wide / 2, 1 - wide / 2), v: clamp(v, high / 2, 1 - high / 2), wide, high };
}

/** The view at `t` seconds of a stretch: its closeness and its middle, in parts of the window: closer, and to one side. */
export function viewOf(seed, spell, n, t) {
  const side = hashOf(seed, spell, n, 30) < 0.5 ? -1 : 1;
  const zoom = 1.07 + 0.09 * (0.5 - 0.5 * Math.cos((Math.PI * t) / 16));
  const room = 0.5 - 0.5 / zoom;
  const start = 6.2831853 * hashOf(seed, spell, n, 31);
  return { zoom, x: 0.9 * room * side * Math.sin((2 * Math.PI * t) / 42 + 0.25 * start), y: 0.6 * room * Math.sin((2 * Math.PI * t) / 50 + start) };
}

/** A source's (u, v) in the frame's pixels. */
export function toFrame(u, v, win, view, mirrored, width, height) {
  let x = (u - win.u) / win.wide + 0.5;
  const y = (v - win.v) / win.high + 0.5;
  if (mirrored) x = 1 - x;
  return [((x - 0.5 - view.x) * view.zoom + 0.5) * width, ((y - 0.5 - view.y) * view.zoom + 0.5) * height];
}

// ---- who is where ----

/** The picture somebody is drawn from. */
const sheetOf = (person) => sheetName(person.who, person.act === 'walks' ? 'walk' : person.act === 'sits' ? 'sit' : 'stand');

/** The closeness of the view that the sizes in the viewer's own scene are worked out for: the middle of what `viewOf` gives. */
const NEARNESS = 1.1;

/** Somebody in the viewer's own scene (FX-93): the feet and the height, in parts of the scene's height, as `buildOf` has it for the open eyes, and how much
 *  narrower they are drawn. The page cannot tell what is in the picture, so nobody is drawn far off: the feet are under the frame. */
function ownSpot(seed, s, person, width, height) {
  const { top, size, slim } = buildOf({ line: s.line ?? eyeLineOf(seed), legs: 1, tall: person.deep, who: person.who, build: person.build }, width, height);
  return { v: 0.5 + ((top + size) / height - 0.5) / NEARNESS, size: size / height / NEARNESS, slim };
}

/** How much longer than they are the legs of somebody in the viewer's own scene are drawn, so that they go out of an upright frame however the view wanders. */
const legsTo = (y, size, height) => Math.max(1, ((1.02 * height - y + 0.8 * size) / size - 0.3) / 0.5);

/** Somebody in stretch `s` at `t` seconds of it: where the feet are and the height, in pixels, how far through their picture's loop they are and the drawn stand-in's stride; null once gone. */
export function standsAt(seed, spell, s, person, t, width, height) {
  const place = placeAt(s.i);
  const mirrored = s.wrong === 'mirrored';
  const view = viewOf(seed, spell, s.n, t);
  const tall = (height / s.win.high) * view.zoom;
  const { stride, feet, head, seconds } = SHEETS[sheetOf(person)];
  const loop = t / seconds + person.phase;
  if (person.act === 'sits') {
    const [u, v, size, facing] = place.seat;
    const [x, y] = toFrame(u, v, s.win, view, mirrored, width, height);
    return { x, y, size: size * TALL[person.who] * tall, facing: mirrored ? -facing : facing, crossing: null, loop };
  }
  const own = s.i < 0 ? ownSpot(seed, s, person, width, height) : null;
  if (person.act === 'walks' && place.walk) {
    const [floor, high, from, to] = place.walk;
    const v = own ? own.v : floor;
    const size = own ? own.size : high * TALL[person.who];
    const right = person.facing > 0;
    const pace = Math.min(0.5, 0.23 / size); // heights a second: somebody near, who fills the frame, strolls
    const wide = s.i < 0 ? width / height : WIDTH / HEIGHT;
    // Already on the way when the eyes shut, a little inside the window.
    const edge = right ? s.win.u - s.win.wide * (0.5 - person.along) : s.win.u + s.win.wide * (0.5 - person.along);
    const u = edge + ((right ? 1 : -1) * pace * size * t) / wide;
    const [x, y] = toFrame(u, v, s.win, view, mirrored, width, height);
    // Gone once no part of them is in the frame, however large they are in it: a leg in front, or the arms of the drawn stand-in.
    const reach = (Math.max(reachOf(sheetOf(person)), 0.3) + 0.01) * size * tall;
    if ((x < -reach || x > width + reach) && (own || u < from || u > to)) return null;
    const steps = pace / 0.29;
    const half = Math.min(Math.asin(Math.min(pace / (steps * 2 * LEG), 1)), 0.45);
    const phase = Math.PI * steps * t + 6.2831853 * person.phase;
    // A whole stride of the picture for each stride of the way, so that the feet keep to the floor.
    return { x, y, size: size * tall, slim: own?.slim ?? 1, longer: own ? legsTo(y, size * tall, height) : 1, facing: mirrored ? -person.facing : person.facing, loop: (pace * t * (feet - head)) / stride + person.phase, crossing: { front: 0, phase, ease: 1, stride: strideOf(phase, half) } };
  }
  const [a, b, top, low, small, large] = place.floor[person.floor] ?? place.floor[0];
  if (own) {
    // Nearer the middle of an upright frame, which is little wider than they are.
    const across = 0.5 + (a + (b - a) * person.across - 0.5) * (width < height ? 0.6 : 1);
    const [x, y] = toFrame(across, own.v, s.win, view, mirrored, width, height);
    return { x, y, size: own.size * tall, slim: own.slim, longer: legsTo(y, own.size * tall, height), facing: mirrored ? -person.facing : person.facing, crossing: null, loop };
  }
  const [x, y] = toFrame(a + (b - a) * person.across, top + (low - top) * person.deep, s.win, view, mirrored, width, height);
  return { x, y, size: (small + (large - small) * person.deep) * TALL[person.who] * tall, facing: mirrored ? -person.facing : person.facing, crossing: null, loop };
}

/** Whether somebody whose feet are at (x, y) of the frame can go on standing there once stretch `s` has come. */
function takes(seed, spell, s, at, width, height) {
  if (s.i < 0) return false; // whoever stands on a photograph's floor would be small in the viewer's own scene, with nothing under them
  const view = viewOf(seed, spell, s.n, 1);
  const mirrored = s.wrong === 'mirrored';
  return placeAt(s.i).floor.some(([a, b, top, low, small, large]) => {
    const [x0, y0] = toFrame(a, top, s.win, view, mirrored, width, height);
    const [x1, y1] = toFrame(b, low, s.win, view, mirrored, width, height);
    const tall = (height / s.win.high) * view.zoom;
    const slack = 0.05 * height;
    return at.x > Math.min(x0, x1) - slack && at.x < Math.max(x0, x1) + slack && at.y > y0 - slack && at.y < y1 + slack
      && at.size > 0.75 * small * tall && at.size < 1.35 * large * tall;
  });
}

/** Where a thing on `spot` is at `view` of stretch `s`: the ground under its middle, its height, and the box it is seen in, [left, top, right, bottom], pixels. */
export function thingAt(s, name, spot, facing, view, width, height) {
  const mirrored = s.wrong === 'mirrored';
  const { metres, sides, under } = THINGS[name];
  const [x, y] = toFrame(spot[0], spot[1], s.win, view, mirrored, width, height);
  const size = (metres / MAN_TALL) * spot[2] * (height / s.win.high) * view.zoom;
  const faces = mirrored ? -facing : facing;
  const [left, right] = faces > 0 ? sides : [sides[1], sides[0]];
  return { x, y, size, facing: faces, box: [x - left * size, y - size, x + right * size, y + under * size] };
}

/**
 * The thing of stretch `s`, { name, spot, facing, win }, or null (FX-99). The share `things` of the stretches have one, but for those where none can
 * be: the viewer's own scene, a place without spots, one that somebody walks across, and one where every spot is covered by `who` (as `whoIn` gives them), cut
 * by the frame, or on a part that is drawn too large or twice. Which it is and where come from the hash, and the next of each is tried in turn.
 * With nobody there a frame narrower or lower than the photograph is cropped round the thing (`win`).
 */
export function thingOf(seed, spell, s, who, things, width, height) {
  const place = placeAt(s.i);
  if (!(things > 0) || s.i < 0 || !place.spots || who?.person.act === 'walks') return null;
  const u = (f) => hashOf(seed, spell, s.n, f);
  if (!(u(70) < CLEAR * things)) return null;
  const strays = STRAYS.filter(({ places }) => places.includes(place.name));
  const [first, spotFirst, facing, turned] = [Math.floor(u(71) * strays.length), Math.floor(u(72) * place.spots.length), u(73) < 0.5 ? -1 : 1, u(74)];
  const looks = Array.from({ length: Math.round(LONGEST / LOOKS) + 1 }, (_, k) => viewOf(seed, spell, s.n, k * LOOKS));
  // How long whoever is there had been on when this stretch began.
  const since = who ? changeAt(seed, spell, s.n) - changeAt(seed, spell, who.home.n) : 0;
  const persons = who && looks.map((_, k) => {
    const at = standsAt(seed, spell, who.home, who.person, since + k * LOOKS, width, height);
    const half = at && Math.max(reachOf(sheetOf(who.person)), 0.3) * at.size * (at.slim ?? 1);
    return at && [at.x - half, at.y - at.size, at.x + half, at.y + 0.03 * at.size];
  });
  const slack = 0.01 * height;
  const clear = (win, name, spot) => {
    const reach = 0.06; // of the source's height round its feet
    const off = (v) => Math.hypot(((spot[0] - v[0]) * WIDTH) / HEIGHT, spot[1] - v[1]);
    if (s.wrong === 'large' && off(place.part) < place.part[2] + reach) return false;
    if (s.wrong === 'twice' && Math.abs(spot[0] - place.twice[2][0]) < place.twice[1][0] + reach && Math.abs(spot[1] - place.twice[2][1]) < place.twice[1][1] + reach) return false;
    return looks.every((view, k) => {
      const [left, top, right, bottom] = thingAt({ ...s, win }, name, spot, facing, view, width, height).box;
      if (left < slack || top < slack || right > width - slack || bottom > height - slack) return false;
      const by = persons?.[k];
      return !by || right < by[0] - slack || left > by[2] + slack || bottom < by[1] - slack || top > by[3] + slack;
    });
  };
  for (let k = 0; k < strays.length; k++) {
    const { views } = strays[(first + k) % strays.length];
    const name = views[Math.floor(turned * views.length)];
    for (let j = 0; j < place.spots.length; j++) {
      const spot = place.spots[(spotFirst + j) % place.spots.length];
      const { wide, high } = s.win;
      const win = who ? s.win : { wide, high, u: clamp(spot[0], wide / 2, 1 - wide / 2), v: clamp(high < 0.9 ? spot[1] : 0.5, high / 2, 1 - high / 2) };
      if (clear(win, name, spot)) return { name, spot, facing, win };
    }
  }
  return null;
}

/**
 * What is drawn at `shutFor` seconds of a spell in a frame of `width` by `height`: `now`, the stretch on show ({ n, i, own, win,
 * t, wrong }: its number, its place or -1, who came with it, its window, how long it has lasted and what is not right); `last`, the
 * one before while the change runs, or null; `gone`, how far the change has gone; and `who` and `whoLast`, who is in each
 * ({ person, home, carried }, home the stretch they came with) or null. `has(n, i)` says whether the photograph of stretch `n`,
 * place `i`, can be drawn: a stretch that has none stays in the one before it, and a first stretch in the viewer's own scene.
 * `line` is the eye line of the people of the open eyes. `thingsOf(n)` is the share of the stretches that have a thing, as stretch `n` takes it: `thing` of `now` and of `last` is theirs (`thingOf`). It costs the same at any second.
 */
export function planOf(seed, spell, shutFor, width, height, has = () => true, line = eyeLineOf(seed), thingsOf = () => 0, lasts = CHANGE) {
  const drawable = (n) => {
    // Each place comes round within two lengths of its row, so past those only the first two stretches are left to look at.
    for (let k = n; k > 0; k = k > 1 && k <= n - 2 * ALL.length ? 1 : k - 1) if (has(k, placeOf(seed, spell, k))) return k;
    return 0;
  };
  const stretchOf = (n) => {
    const chosen = placeOf(seed, spell, n);
    const i = chosen >= 0 && has(n, chosen) ? chosen : -1;
    const own = personOf(seed, spell, n);
    return { n, i, own, line, win: windowOf(i, own, width, height), t: shutFor - changeAt(seed, spell, n), wrong: i < 0 && chosen >= 0 ? 'mirrored' : wrongOf(seed, spell, n) };
  };
  // Somebody is carried over only into a stretch of an odd number, so that who is there does not hang on all who came before.
  const whoIn = (s) => {
    if (s.n % 2 === 1) {
      const from = stretchOf(drawable(s.n - 1));
      if (from.i >= 0 && from.own && from.own.carries && from.own.act !== 'walks') { // nor out of the viewer's own scene, where they are near
        // Judged at the middle of the change, a moment the whole stretch shares.
        const then = changeAt(seed, spell, s.n) + CHANGE / 2;
        const at = standsAt(seed, spell, from, from.own, then - changeAt(seed, spell, from.n), width, height);
        if (at && takes(seed, spell, s, at, width, height)) return { person: from.own, home: from, carried: true };
      }
    }
    return s.own ? { person: s.own, home: s, carried: false } : null;
  };
  const n = stretchAt(seed, spell, shutFor);
  const at = drawable(n);
  const now = stretchOf(at);
  const gone = at === n && n > 0 ? clamp((shutFor - changeAt(seed, spell, n)) / lasts, 0, 1) : 1;
  const last = gone < 1 ? stretchOf(drawable(n - 1)) : null;
  const [who, whoLast] = [whoIn(now), last ? whoIn(last) : null];
  for (const [s, on] of [[now, who], [last, whoLast]]) {
    if (!s) continue;
    s.thing = thingOf(seed, spell, s, on, thingsOf(s.n), width, height);
    if (s.thing) s.win = s.thing.win;
  }
  return { n, now, last, gone, who, whoLast };
}

// ---- the photographs ----

/** The milliseconds a photograph has to come in. */
const WAIT = 20000;

const photographs = PLACES.map(() => ({ bytes: null, done: false }));
let loading = null;

async function load(place, kept) {
  try {
    // One that does not come within WAIT has failed: a save waits for them.
    const answer = await fetch(new URL(`../scenes/dream/${place.name}.jpg`, import.meta.url), { signal: AbortSignal.timeout(WAIT) });
    if (!answer.ok) return;
    const bitmap = await createImageBitmap(await answer.blob(), { colorSpaceConversion: 'none' });
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(bitmap, 0, 0, WIDTH, HEIGHT);
    bitmap.close();
    kept.bytes = context.getImageData(0, 0, WIDTH, HEIGHT).data;
  } catch { /* the viewer's own scene goes on in its place */ } finally {
    kept.done = true;
  }
}

/** Fetches the photographs, once, and resolves when each has come or failed. */
function readyPlaces() {
  loading ??= Promise.all(PLACES.map((place, i) => load(place, photographs[i]))).then(() => undefined);
  return loading;
}

/** Fetches the photographs and the pictures of the people and, where the profile has them, of the things, and resolves when each has come or failed. */
export const ready = (use) => Promise.all([readyPlaces(), readyPeople(undefined, !use || use.curves.things?.some(([, v]) => v > 0) ? Object.keys(THINGS) : [])]).then(() => undefined);

/** For the tests: the last frame drawn, { spell, shutFor, stretch, place, person, thing, wrong, page, change }. */
export const seen = { spell: null, shutFor: null, stretch: null, place: null, person: null, thing: null, wrong: null, page: false, change: 1 };

// ---- the shaders ----

const COPY = `
uniform sampler2D uImage;
out vec4 outColour;
void main() { outColour = vec4(texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb, 1.0); }`;

// The source small: each texel the mean of 8 by 8 places in its part of the source.
const LOW_W = 64;
const LOW_H = 36;
const LOW = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  vec2 size = vec2(textureSize(uImage, 0));
  vec3 sum = vec3(0.0);
  for (int j = 0; j < 8; j++) for (int i = 0; i < 8; i++) {
    vec2 at = (floor(gl_FragCoord.xy) + (vec2(i, j) + 0.5) / 8.0) / vec2(${LOW_W}.0, ${LOW_H}.0);
    sum += texelFetch(uImage, ivec2(at * size), 0).rgb;
  }
  outColour = vec4(sum / 64.0, 1.0);
}`;

const MEAN = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  vec3 sum = vec3(0.0);
  for (int j = 0; j < ${LOW_H}; j++) for (int i = 0; i < ${LOW_W}; i++) sum += texelFetch(uImage, ivec2(i, j), 0).rgb;
  outColour = vec4(sum / ${LOW_W * LOW_H}.0, 1.0);
}`;

// The coarse light: the small source spread wide, so that it holds where the light is and no shape of a thing.
const WIDE = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), last = ivec2(${LOW_W - 1}, ${LOW_H - 1});
  vec4 sum = vec4(0.0);
  for (int j = -14; j <= 14; j++) for (int i = -20; i <= 20; i++) {
    float w = exp(-(float(i * i) / 162.0 + float(j * j) / 82.0));
    sum += w * vec4(texelFetch(uImage, clamp(here + ivec2(i, j), ivec2(0), last), 0).rgb, 1.0);
  }
  outColour = vec4(sum.rgb / sum.a, 1.0);
}`;

/** Exported for the test that holds the text of its page (tests/internal-hallucination.test.mjs). */
export const STAGE = `
uniform sampler2D uSharp;     // the source, read between texels
uniform sampler2D uLow;       // the source small
uniform sampler2D uMean;      // its mean, one texel
uniform sampler2D uWide;      // its coarse light
uniform vec2 uSize;           // the frame, pixels
uniform vec2 uSource;         // the source, pixels
uniform vec2 uMiddle;         // the window's middle and size, parts of the source
uniform vec2 uSpan;
uniform vec3 uView;           // the view's middle, off the window's, and its closeness
uniform bool uMirrored;
uniform bool uDouble;         // one thing is there twice
uniform vec2 uThing;          // its middle, its half width and height, and the middle of the second one, parts of the source
uniform vec2 uReach;
uniform vec2 uTwice;
uniform float uFeather;       // how far in from its rim it is mixed into where it is, parts of the source's height
uniform float uLarge;         // how many times larger the part is, 1 for none
uniform vec3 uPart;           // the part's middle, and how far it reaches (parts of the source's height)
uniform float uOther;         // how much of the light comes from the other side
uniform bool uPaged;          // a page: its corner and its sides
uniform vec2 uCorner;
uniform vec2 uAcross;
uniform vec2 uDown;
uniform int uWriting;         // the writing's own number
uniform vec3 uFeet;           // somebody's feet and height, pixels; height 0 for nobody
uniform float uFootDark;     // how dark the floor is under them
out vec4 outColour;
${HASH_GLSL}
const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);

// Read between texels by a curve through four each way (Catmull-Rom), in nine filtered reads, so that a closer view stays clear.
vec3 crisp(vec2 uv) {
  vec2 at = uv * uSource;
  vec2 mid = floor(at - 0.5) + 0.5;
  vec2 f = at - mid;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  vec2 w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2;
  vec2 p0 = (mid - 1.0) / uSource, p3 = (mid + 2.0) / uSource, p12 = (mid + w2 / w12) / uSource;
  vec3 c = texture(uSharp, p12).rgb * w12.x * w12.y;
  c += texture(uSharp, vec2(p0.x, p12.y)).rgb * w0.x * w12.y + texture(uSharp, vec2(p3.x, p12.y)).rgb * w3.x * w12.y;
  c += texture(uSharp, vec2(p12.x, p0.y)).rgb * w12.x * w0.y + texture(uSharp, vec2(p12.x, p3.y)).rgb * w12.x * w3.y;
  c += texture(uSharp, p0).rgb * w0.x * w0.y + texture(uSharp, vec2(p3.x, p0.y)).rgb * w3.x * w0.y;
  c += texture(uSharp, vec2(p0.x, p3.y)).rgb * w0.x * w3.y + texture(uSharp, p3).rgb * w3.x * w3.y;
  // What a closer view takes from the finest detail is given back.
  vec2 o = 1.1 / uSource;
  vec3 round = 0.25 * (texture(uSharp, uv + vec2(o.x, 0.0)).rgb + texture(uSharp, uv - vec2(o.x, 0.0)).rgb + texture(uSharp, uv + vec2(0.0, o.y)).rgb + texture(uSharp, uv - vec2(0.0, o.y)).rgb);
  return max(c + 0.45 * clamp(c - round, -0.12, 0.12), 0.0);
}
vec3 low(vec2 uv) { return texture(uLow, uv).rgb; }
float wide(vec2 uv) { return dot(texture(uWide, uv).rgb, LUM); }

${MARKS_GLSL}

vec3 place(vec2 uv) {
  float tall = uSource.x / uSource.y;
  if (uLarge > 1.0) {
    // The part and what is near it are drawn larger, less and less out to where the rest of the place is as it was.
    vec2 off = (uv - uPart.xy) * vec2(tall, 1.0);
    float r = length(off) / uPart.z;
    if (r < 1.0) {
      // The place read at r * mix(1 / uLarge, 1, r^2 (3 - 2r)): always growing with r, so that nothing folds.
      uv = uPart.xy + (uv - uPart.xy) * mix(1.0 / uLarge, 1.0, r * r * (3.0 - 2.0 * r));
    }
  }
  vec3 c = crisp(uv);
  if (uDouble) {
    // The thing again beside itself, the same way round and the same size, and its shadow where it is.
    vec2 rim = (uReach - abs(uv - uTwice)) * vec2(tall, 1.0);
    float in2 = min(rim.x, rim.y);
    c *= 1.0 - 0.4 * smoothstep(-0.03, 0.0, in2);
    if (in2 > 0.0) c = mix(c, crisp(uv - uTwice + uThing), smoothstep(0.0, uFeather, in2));
  }
  if (uPaged) {
    vec2 d = uv - uCorner;
    float det = uAcross.x * uDown.y - uAcross.y * uDown.x;
    vec2 q = vec2(d.x * uDown.y - d.y * uDown.x, uAcross.x * d.y - uAcross.y * d.x) / det;
    vec2 px = vec2(1.0) / (vec2(length(uAcross * uSource), length(uDown * uSource)));
${SHEET_EDGE_GLSL}
    if (inside > 0.0) {
      vec3 light = 0.5 * low(uv) + 0.5 * texture(uLow, uCorner + 0.5 * (uAcross + uDown)).rgb;
${SHEET_PAPER_GLSL}
      float cell = 21.0 / 0.8 / length(uAcross * uSource);
      paper *= 1.0 - 0.66 * writing(q, clamp(1.3 * cell, 0.06, 0.4));
      paper *= 0.97 + 0.03 * smoothstep(0.0, 0.02, abs(q.y - 0.5));
      c = mix(c, paper, inside);
    }
  }
  return c;
}

void main() {
  vec2 w = (gl_FragCoord.xy / uSize - 0.5) / uView.z + uView.xy + 0.5;
  if (uMirrored) w.x = 1.0 - w.x;
  vec2 uv = uMiddle + (w - 0.5) * uSpan;
  vec3 c = place(uv);
  if (uOther > 0.0) {
    float ratio = clamp((wide(vec2(1.0 - uv.x, uv.y)) + 0.03) / (wide(uv) + 0.03), 0.4, 2.3);
    c *= mix(1.0, ratio, uOther);
  }
  float mean = dot(texelFetch(uMean, ivec2(0), 0).rgb, LUM);
  float l = dot(c, LUM);
  c = max(l + 1.3 * (c - l), 0.0);
  c *= clamp(${(LIGHT / 255).toFixed(5)} / max(mean, 0.02), 0.25, 2.0) * pow((l + 0.03) / (mean + 0.03), 0.14);
  c *= vec3(1.06, 1.0, 0.9);
  // The brightest are held under white, so that a window stays a window.
  c = mix(c, 0.72 + 0.24 * (1.0 - exp(-(c - 0.72) / 0.24)), step(0.72, c));
  if (uFeet.z > 0.0) {
    vec2 f = (gl_FragCoord.xy - uFeet.xy) / uFeet.z;
    c *= 1.0 - uFootDark * exp(-dot(f * vec2(7.0, 30.0), f * vec2(7.0, 30.0)));
  }
  outColour = vec4(c, 1.0);
}`;

// The change of place. Each part of the frame has its own moment: the sides before the middle, parts alike in brightness first.
const TURN = `
uniform sampler2D uImage;
uniform sampler2D uNext;
uniform vec2 uSize;
uniform float uGone;          // 0 to 1
uniform int uSeed;
out vec4 outColour;
${HASH_GLSL}
float noise(vec2 p, int k) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  ivec2 c = ivec2(i);
  vec4 v = vec4(grainHash(c.x, c.y, k, uSeed, 92), grainHash(c.x + 1, c.y, k, uSeed, 92), grainHash(c.x, c.y + 1, k, uSeed, 92), grainHash(c.x + 1, c.y + 1, k, uSeed, 92)) / 4294967296.0;
  return mix(mix(v.x, v.y, f.x), mix(v.z, v.w, f.x), f.y);
}
void main() {
  vec2 p = gl_FragCoord.xy / uSize;
  vec3 now = texelFetch(uImage, ivec2(gl_FragCoord.xy), 0).rgb;
  vec3 next = texelFetch(uNext, ivec2(gl_FragCoord.xy), 0).rgb;
  float a = 0.0, b = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 at = p + vec2(i, j) * vec2(0.018, 0.032);
    a += dot(texture(uImage, at).rgb, vec3(0.3333)) / 9.0;
    b += dot(texture(uNext, at).rgb, vec3(0.3333)) / 9.0;
  }
  float away = clamp(length((p - 0.5) * vec2(1.7, 1.3)), 0.0, 1.0);
  float big = noise(p * vec2(6.0, 4.0), 1) * 0.7 + noise(p * vec2(17.0, 10.0), 2) * 0.3;
  float when = 0.42 * (1.0 - away) + 0.33 * big + 0.25 * clamp(3.0 * abs(a - b), 0.0, 1.0);
  // The moments are spread over the whole change, so that as much of the frame turns in one frame as in another, and each part
  // takes 0.55 of it.
  float x = clamp((uGone - 0.45 * smoothstep(0.1, 0.72, when)) / 0.55, 0.0, 1.0);
  float w = mix(x, x * x * (3.0 - 2.0 * x), 0.15);
  outColour = vec4(mix(now, next, w), 1.0);
}`;

// ---- three other ways, on trial (DR-25) ----

/** The size of the picture the border of `by_things` is worked out on. */
const MAP_W = 160;
const MAP_H = 90;

/** A picture small, each texel the mean of 4 by 4 places in its part of it. */
const SMALL = `
uniform sampler2D uImage;
out vec4 outColour;
void main() {
  vec3 sum = vec3(0.0);
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) sum += texture(uImage, (floor(gl_FragCoord.xy) + (vec2(i, j) + 0.5) / 4.0) / vec2(${MAP_W}.0, ${MAP_H}.0)).rgb;
  outColour = vec4(sum / 16.0, 1.0);
}`;

/**
 * When each part of the frame turns from the place `a` to the place `b` ([r, g, b, 1] floats, MAP_W by MAP_H), 0 to 1. A border sets out from where the two
 * are most alike and goes slowly over an edge of either and over what differs, and quickly over what is plain and alike in both: so at most moments it
 * lies along edges that are in the pictures. The moments are those of its coming, spread so that as much of the frame turns in one second as in another.
 */
export function mapOf(a, b) {
  const count = MAP_W * MAP_H;
  const off = (p, i, q, j) => Math.hypot(p[4 * i] - q[4 * j], p[4 * i + 1] - q[4 * j + 1], p[4 * i + 2] - q[4 * j + 2]);
  const apart = Float64Array.from({ length: count }, (_, i) => off(a, i, b, i));
  const come = new Float64Array(count).fill(Infinity);
  const heap = [];
  const swap = (i, j) => { [heap[i], heap[j]] = [heap[j], heap[i]]; };
  const put = (at, i) => { heap.push([at, i]); for (let k = heap.length - 1; k > 0;) { const up = (k - 1) >> 1; if (heap[up][0] <= heap[k][0]) break; swap(up, k); k = up; } };
  const take = () => {
    const first = heap[0];
    const end = heap.pop();
    if (heap.length) { heap[0] = end; for (let k = 0; ;) { let low = k; for (const c of [2 * k + 1, 2 * k + 2]) if (c < heap.length && heap[c][0] < heap[low][0]) low = c; if (low === k) break; swap(low, k); k = low; } }
    return first;
  };
  // It sets out from the one place in fifty where they are most alike.
  const like = Float64Array.from(apart).sort()[Math.floor(count / 50)];
  for (let i = 0; i < count; i++) if (apart[i] <= like) { come[i] = 0; put(0, i); }
  while (heap.length) {
    const [at, i] = take();
    if (at > come[i]) continue;
    const [x, y] = [i % MAP_W, Math.floor(i / MAP_W)];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [u, v] = [x + dx, y + dy];
      if (u < 0 || v < 0 || u >= MAP_W || v >= MAP_H) continue;
      const j = v * MAP_W + u;
      const then = at + 0.004 + off(a, i, a, j) + 0.6 * off(b, i, b, j) + 0.05 * apart[j];
      if (then < come[j]) { come[j] = then; put(then, j); }
    }
  }
  const order = Array.from({ length: count }, (_, i) => i).sort((i, j) => come[i] - come[j] || i - j);
  const when = new Float32Array(count);
  order.forEach((i, k) => { when[i] = (k + 0.5) / count; });
  return when;
}

// Each part of the frame is of the one place or the other. The map is read where the place before was when it was made, and by the colour of that place here, so that its
// border follows the full picture's edges.
const BY_THINGS = `
uniform sampler2D uImage;     // the place before, with nobody in it
uniform sampler2D uNext;
uniform sampler2D uMap;       // the colour of the place before, small, and the moment it turns
uniform vec2 uSize;
uniform vec3 uView;           // the view now, and when the map was made
uniform vec3 uThen;
uniform float uGone;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec3 now = texelFetch(uImage, here, 0).rgb;
  vec2 w = (gl_FragCoord.xy / uSize - 0.5) / uView.z + uView.xy;
  vec2 at = ((w - uThen.xy) * uThen.z + 0.5) * vec2(${MAP_W}.0, ${MAP_H}.0) - 0.5;
  ivec2 mid = ivec2(floor(at + 0.5));
  float sum = 0.0, all = 0.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    ivec2 k = clamp(mid + ivec2(i, j), ivec2(0), ivec2(${MAP_W - 1}, ${MAP_H - 1}));
    vec4 m = texelFetch(uMap, k, 0);
    vec2 d = vec2(mid + ivec2(i, j)) - at;
    vec3 c = m.rgb - now;
    float weight = exp(-0.5 * dot(d, d)) * (exp(-dot(c, c) / 0.006) + 0.002);
    sum += weight * m.a;
    all += weight;
  }
  float when = sum / all;
  float w1 = clamp(0.5 + (uGone * 1.02 - 0.01 - when) / max(1.5 * fwidth(when), 0.0015), 0.0, 1.0);
  outColour = vec4(mix(now, texelFetch(uNext, here, 0).rgb, w1), 1.0);
}`;

// The view goes past something near and out of focus, wide enough to hide where the one picture ends and the other begins, and comes out in the next
// place. What is near goes by faster than what is far. It never covers more than its own width, and it is dark and not black.
const PAST = 0.34;
const BY_VIEW = `
uniform sampler2D uImage;
uniform sampler2D uNext;
uniform vec2 uSize;
uniform float uGone;
uniform float uWay;           // 1 to the right, -1 to the left
out vec4 outColour;
void main() {
  vec2 p = gl_FragCoord.xy / uSize;
  if (uWay < 0.0) p.x = 1.0 - p.x;
  float soft = 0.012;
  float left = mix(1.0 + soft, -${PAST.toFixed(2)} - soft, uGone);  // its left edge, and its right
  float right = left + ${PAST.toFixed(2)};
  vec2 a = vec2(p.x + 0.55 * (1.0 + soft - left), p.y);
  vec2 b = vec2(p.x - 0.55 * (right + soft), p.y);
  if (uWay < 0.0) { a.x = 1.0 - a.x; b.x = 1.0 - b.x; }
  float inside = smoothstep(left - soft, left + soft, p.x) * (1.0 - smoothstep(right - soft, right + soft, p.x));
  vec3 c = p.x < 0.5 * (left + right) ? texture(uImage, a).rgb : texture(uNext, b).rgb;
  if (inside > 0.0) {
    // In what light there is of the two places at its height, each on the side that is turned to it.
    vec3 one = vec3(0.0), two = vec3(0.0);
    float all = 0.0;
    for (int j = 0; j < 8; j++) for (int i = 0; i < 6; i++) {
      vec2 at = (vec2(i, j) + 0.5) / vec2(6.0, 8.0);
      float w = exp(-4.0 * (at.y - p.y) * (at.y - p.y));
      one += w * texture(uImage, at).rgb;
      two += w * texture(uNext, at).rgb;
      all += w;
    }
    float u = (p.x - left) / ${PAST.toFixed(2)};
    float face = smoothstep(0.13, 0.16, u) * (1.0 - smoothstep(0.84, 0.87, u)); // a flat front between two sides
    vec3 lit = mix(one, two, smoothstep(0.0, 1.0, u)) / all;
    c = mix(c, lit * mix(0.5, 0.31 + 0.05 * cos(6.0 * u), face), inside);
  }
  outColour = vec4(c, 1.0);
}`;

// The view turns along a bare wall that the two places share: it comes in at the side in the light of the one, fills most of the frame, and goes out at the
// other side in the light of the other.
const BARE = 0.7;
const BY_ONE = `
uniform sampler2D uImage;
uniform sampler2D uNext;
uniform vec2 uSize;
uniform float uGone;
uniform float uWay;
out vec4 outColour;
${HASH_GLSL}
// The light of a wall at the side of a place: the mean of the upper part there, and how it falls from the ceiling to the floor.
vec3 wall(sampler2D from, float side, float y) {
  vec3 sum = vec3(0.0), here = vec3(0.0);
  float all = 0.0;
  for (int j = 0; j < 10; j++) for (int i = 0; i < 6; i++) {
    vec2 at = vec2(abs(side - (float(i) + 0.5) * 0.05), (float(j) + 0.5) * 0.09);
    float w = exp(-6.0 * (at.y - y) * (at.y - y));
    vec3 c = texture(from, at).rgb;
    sum += c / 60.0;
    here += w * c;
    all += w;
  }
  return mix(sum, here / all, 0.45);
}
void main() {
  vec2 p = gl_FragCoord.xy / uSize;
  if (uWay < 0.0) p.x = 1.0 - p.x;
  float soft = 0.003;
  float left = mix(1.0 + soft, -${BARE.toFixed(2)} - soft, uGone);
  float right = left + ${BARE.toFixed(2)};
  vec2 a = vec2(p.x + 0.8 * (1.0 + soft - left), p.y);
  vec2 b = vec2(p.x - 0.8 * (right + soft), p.y);
  if (uWay < 0.0) { a.x = 1.0 - a.x; b.x = 1.0 - b.x; }
  vec3 c = p.x < 0.5 * (left + right) ? texture(uImage, a).rgb : texture(uNext, b).rgb;
  float inside = smoothstep(left - soft, left + soft, p.x) * (1.0 - smoothstep(right - soft, right + soft, p.x));
  if (inside > 0.0) {
    float u = (p.x - left) / ${BARE.toFixed(2)};
    vec3 lit = mix(wall(uImage, uWay < 0.0 ? 0.0 : 1.0, p.y), wall(uNext, uWay < 0.0 ? 1.0 : 0.0, p.y), smoothstep(0.1, 0.9, u));
    ivec2 grain = ivec2(floor(vec2(u * ${BARE.toFixed(2)} * uSize.x, gl_FragCoord.y) / 2.0));
    lit *= 1.0 + 0.05 * (float(grainHash(grain.x, grain.y, 5, 0, 92)) / 4294967296.0 - 0.5);
    lit *= 1.0 - 0.25 * exp(-u * 30.0) - 0.25 * exp(-(1.0 - u) * 30.0); // darker toward its two corners
    c = mix(c, lit, inside);
  }
  outColour = vec4(c, 1.0);
}`;

const LAY = `
uniform sampler2D uImage;     // the input
uniform sampler2D uDream;
uniform float uAmount;
out vec4 outColour;
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  outColour = vec4(mix(texelFetch(uImage, here, 0).rgb, clamp(texelFetch(uDream, here, 0).rgb, 0.0, 1.0), uAmount), 1.0);
}`;

// A gpu -> what is kept from render to render, since a still picture makes a session for every draw: `places` and `shapes`, the
// photographs and the outlines as textures, and `looks`, for each seed the spell it drew last and which of its stretches
// began without their photograph (`late`). Those stay without it for the rest of that look, so that nothing is cut in.
const TABLES = new WeakMap();

export default {
  name: 'internal-hallucination',
  prototype,
  ready,
  letGo,
  index: 'https://effectindex.com/effects/internal-hallucination',
  title: 'Internal hallucination',
  summary:
    'A waking dream over the whole frame: the viewer\'s own scene in the light of an evening, or an ordinary place that is somewhere else, with somebody in it who is not there and one thing that is not right. After a few seconds the place has become another. Drawn by the page\'s own code from the frame, from photographs that are in the public domain and from pictures of rendered people made from the Microsoft Rocketbox library (MIT licence), and with `things` now and then a chair, boots, a plant or a rat that does not belong there, from models in the public domain (CC0); every figure is guessed.',
  flicker: false,
  built_to:
    'the owner\'s word of 2026-12-24, that it feels like dreaming while awake, vivid and like real life, and the descriptions of closed-eye scenes the order FX-91 links',
  params: [
    { name: 'amount', low: 0, high: 1, default: 0, does: 'How much of the frame is the dream: 0 leaves the input, 1 draws the dream alone.', strength: true },
    { name: 'things', low: 0, high: 1, default: 0, does: 'The share of the places, of those that show a floor, with an ordinary thing in them that does not belong there: a chair, rubber boots, a potted plant or a rat.' },
    { name: 'by_things', low: 0, high: 1, default: 0, does: 'On trial: above 0 the place changes part by part, each part wholly of one place or the other, with the border along edges in the pictures.', steady: true },
    { name: 'by_view', low: 0, high: 1, default: 0, does: 'On trial: above 0 the view goes past something near and dark and comes out in the next place.', steady: true },
    { name: 'by_one', low: 0, high: 1, default: 0, does: 'On trial: above 0 the view goes along a bare stretch of wall and floor that the two places share.', steady: true },
  ],
  create(gpu, { seed = 0 } = {}) {
    const copy = gpu.program('internal-hallucination/copy', COPY);
    const lower = gpu.program('internal-hallucination/low', LOW);
    const average = gpu.program('internal-hallucination/mean', MEAN);
    const spread = gpu.program('internal-hallucination/wide', WIDE);
    const stage = gpu.program('internal-hallucination/stage', STAGE);
    const turn = gpu.program('internal-hallucination/turn', TURN);
    const lay = gpu.program('internal-hallucination/lay', LAY);
    let border = null; // for `by_things`: the change its map is of, the map, and the same as a texture
    const drawPerson = gpu.program('apparitions/person', PERSON);
    if (!TABLES.has(gpu)) {
      TABLES.set(gpu, { generation: gpu.generation, places: new Map(), shapes: new Map(), looks: new Map() });
    }
    const { looks } = TABLES.get(gpu);
    /** The table `name` of textures. What a lost context held is gone with it (WB-68), told by the context's number: the page draws before any listener of ours is called. */
    const tableOf = (name) => {
      const tables = TABLES.get(gpu);
      if (tables.generation !== gpu.generation) { tables.places.clear(); tables.shapes.clear(); tables.generation = gpu.generation; }
      return tables[name];
    };
    const crowd = createPeople(gpu);
    const strays = createThings(gpu, { exposure: EXPOSURE, texturesOf: crowd.texturesOf });
    let warm = false;
    let laid = false;

    /** A source made ready to be read: sharp, small and its mean. */
    const readied = (texture, width, height, make) => {
      const sharp = make(width, height, 'rgba16f');
      const low = make(LOW_W, LOW_H, 'rgba16f');
      const mean = make(1, 1, 'rgba16f');
      const wide = make(LOW_W, LOW_H, 'rgba16f');
      gpu.pass({ program: copy, inputs: { uImage: texture }, target: sharp });
      gpu.pass({ program: lower, inputs: { uImage: texture }, target: low });
      gpu.pass({ program: average, inputs: { uImage: low }, target: mean });
      gpu.pass({ program: spread, inputs: { uImage: low }, target: wide });
      return { sharp, low, mean, wide, width, height };
    };

    const photograph = (i) => {
      const places = tableOf('places');
      if (!places.has(i)) {
        const bytes = gpu.acquire(WIDTH, HEIGHT, 'rgba8');
        gpu.upload(bytes, WIDTH, HEIGHT, photographs[i].bytes);
        places.set(i, readied(bytes, WIDTH, HEIGHT, gpu.create));
        gpu.release(bytes);
      }
      return places.get(i);
    };

    const shapeTexture = (build, view) => {
      const shapes = tableOf('shapes');
      const key = `${build} ${view}`;
      if (!shapes.has(key)) {
        const texture = gpu.create(SHAPE_W, SHAPE_H, 'rgba8');
        gpu.upload(texture, SHAPE_W, SHAPE_H, shapeTexels(build, view));
        shapes.set(key, texture);
      }
      return shapes.get(key);
    };

    /** Whether the photograph of a stretch can be drawn in this look: it had come when the stretch was first drawn, or it was `waited` for and has come. */
    const lookBy = (spell, shutFor, waited) => {
      // A render that waited draws what is there, and neither reads nor changes what the frames on the page have met.
      if (waited) return { has: (n, i) => i < 0 || Boolean(photographs[i].bytes), sheet: (person) => ({ name: has(sheetOf(person)) ? sheetOf(person) : null, here: 1 }), share: (share) => () => share, isThere: (s) => Boolean(s.thing) && has(s.thing.name) };
      let look = looks.get(seed);
      if (!look || look.spell !== spell || shutFor < look.shutFor) looks.set(seed, (look = { spell, late: new Set(), sheets: new Map(), things: new Map() })); // another look
      const still = look.shutFor === shutFor;
      look.shutFor = shutFor;
      return {
        has: (n, i) => {
          if (i >= 0 && !photographs[i].bytes) look.late.add(n);
          return i < 0 || !look.late.has(n);
        },
        /** A person's picture: its `name`, or null where it is not there, and how much of them is `here` (`lateShare`), kept by the stretch they came with. */
        sheet: (person) => {
          const name = sheetOf(person);
          if (!look.sheets.has(person.from)) look.sheets.set(person.from, {});
          return { here: lateShare(gpu, name, look.sheets.get(person.from), shutFor, still), name: has(name) ? name : null };
        },
        /** The share of the stretches with a thing, as stretch `n` of this look takes it: what it was when the stretch was first drawn holds for all of it. */
        share: (share) => (n) => {
          if (!look.things.has(n)) look.things.set(n, { share, missed: null });
          return look.things.get(n).share;
        },
        /** Whether the thing of a stretch is there: its picture had come when the stretch was first drawn. One that comes later waits for the next place. */
        isThere: (s) => {
          if (!s.thing) return false;
          const kept = look.things.get(s.n);
          kept.missed ??= !has(s.thing.name);
          return !kept.missed && has(s.thing.name);
        },
      };
    };

    /** Asks for the pictures of whoever is in this stretch and the next, and of the next spell's first two: their sheets, the soonest first. Before them those `on` who came with
     *  another stretch: carried over from two before, or still there because a photograph came late. */
    const wantPeople = (spell, shutFor, on) => {
      const n = stretchAt(seed, spell, shutFor);
      const people = [[spell, n], [spell, Math.max(n - 1, 0)], [spell, n + 1], [spell + 1, 0], [spell + 1, 1]].map(([k, m]) => personOf(seed, k, m)).filter(Boolean);
      const names = new Set(people.map(sheetOf));
      want([...new Set([...on.map(sheetOf).filter((name) => !names.has(name)), ...names])], performance.now(), gpu);
    };

    /** What the person's shader is told, `spot` from `stands`. */
    const uniformsOf = (person, spot, t, height) => {
      const [breath, shift, phase] = person.breath;
      const walks = spot.crossing !== null;
      const looked = person.act === 'looks away' ? smooth((t - person.when) / 1.4) : 1;
      const view = person.turned && !walks ? 'turned' : 'front';
      return personUniforms({
        e: { build: person.build, smoke: [person.phase, person.across] }, walks, crossing: spot.crossing,
        x: spot.x, y: spot.y - 0.8 * spot.size, size: spot.size, turn: 0, share: person.solid, soft: 0, come: 1, lum: 1,
        facing: spot.facing, slim: spot.slim ?? 1, longer: spot.longer ?? 1, view,
        head: view === 'turned' ? -TURNED * looked : 0,
        lean: 0.005 * Math.sin((2 * Math.PI * t) / shift + 2 * phase), rise: 0.003 * Math.sin((2 * Math.PI * t) / breath + phase), time: t,
      }, Math.max(0.0012 * height, 0.7), height);
    };

    return {
      apply({ input, output, values, info, width, height }) {
        const amount = values.amount;
        const temps = [];
        const take = (w, h, format) => { const t = gpu.acquire(w, h, format); temps.push(t); return t; };
        const spell = info?.spell ?? 0;
        const shutFor = Math.max(info?.shutFor ?? info?.seconds ?? 0, 0);
        const scene = info?.scene ?? input;
        if (info?.scene) readyPlaces();
        if (info?.repeat !== undefined && !warm) {
          warm = true;
          crowd.warmUp(input, output);
        }
        if (info?.repeat !== undefined && !laid && values.things > 0) {
          laid = true;
          const lit = crowd.lightOf(input);
          strays.warmUp(input, output, lit);
          lit.release();
        }
        const look = lookBy(spell, shutFor, info?.waited === true);

        const way = wayOf(values);
        const { n, now, last, gone, who, whoLast } = planOf(seed, spell, shutFor, width, height, look.has, info?.eyeLine, look.share(values.things ?? 0), way ? WAYS[way] : CHANGE);
        if (info?.scene && values.things > 0) want(Object.keys(THINGS), performance.now(), gpu);
        if (info?.scene) wantPeople(spell, shutFor, [who, whoLast].filter(Boolean).map(({ person }) => person));

        let home = null;
        const sourceOf = (i) => (i >= 0 ? photograph(i) : (home ??= readied(scene, width, height, take)));

        /** Somebody drawn on `ground`, in the light of `places`, the picture of each place with nobody in it: the one, or the one that goes and the one that comes, mixed by how far the change has gone. */
        const withPerson = (ground, found, places = [ground]) => {
          if (!found?.spot) return ground;
          const { person, spot, t, sheet, here } = found;
          const target = take(width, height, 'rgba16f');
          if (sheet) {
            const lit = places.length > 1 ? crowd.lightBetween(...places, gone) : crowd.lightOf(ground);
            const [, shift, phase] = person.breath;
            crowd.draw({
              image: ground, ground, target, lit, name: sheet, x: spot.x, y: spot.y - 0.8 * spot.size, size: spot.size, slim: spot.slim ?? 1, longer: spot.longer ?? 1, loop: spot.loop, facing: spot.facing, shade: !person.ordinary,
              move: ['walks', 'sits'].includes(person.act) ? [0, 0] : [0.004 * Math.sin((2 * Math.PI * t) / shift + phase), 0], share: BODY * here, seated: person.act === 'sits',
            });
            lit.release();
            return target;
          }
          const walks = spot.crossing !== null;
          const shape = shapeTexture(person.build, walks ? 'side' : person.turned ? 'turned' : 'front');
          gpu.pass({ program: drawPerson, inputs: { uImage: ground, uGround: ground, uShape: shape, uSide: shape }, uniforms: uniformsOf(person, spot, t, height), target });
          return target;
        };
        /** The thing of a stretch drawn on its floor, in the light of the place. */
        const withThing = (ground, s) => {
          if (!look.isThere(s)) { s.thing = null; return ground; }
          const target = take(width, height, 'rgba16f');
          const lit = crowd.lightOf(ground);
          s.thingAt = thingAt(s, s.thing.name, s.thing.spot, s.thing.facing, viewOf(seed, spell, s.n, s.t), width, height);
          strays.draw({ image: ground, ground, target, lit, name: s.thing.name, ...s.thingAt });
          lit.release();
          return target;
        };
        const spotOf = (found) => {
          if (!found) return null;
          const t = shutFor - changeAt(seed, spell, found.home.n);
          const { name: sheet, here } = look.sheet(found.person);
          // Nobody stands in for one who sits.
          const spot = here === 0 ? null : sheet || found.person.act !== 'sits' ? standsAt(seed, spell, found.home, found.person, t, width, height) : null;
          return { person: found.person, t, sheet, here, spot };
        };

        /** One stretch drawn, with `found` in it where they are given. */
        const drawStretch = (s, found, floorOnly, t = s.t) => {
          const source = sourceOf(s.i);
          const place = placeAt(s.i);
          const view = viewOf(seed, spell, s.n, t);
          const u = (f) => hashOf(seed, spell, s.n, f);
          // Nobody has marked a part of the viewer's own scene: one to the side of the middle.
          const side = u(40) < 0.5 ? -1 : 1;
          const part = place.part ?? [0.5 + side * (0.1 + 0.1 * u(41)), 0.45 + 0.2 * u(42), 0.42];
          const paged = Boolean(place.page) && u(45) < 0.55 && s.wrong !== 'twice';
          const spot = found?.spot;
          const target = take(width, height, 'rgba16f');
          gpu.pass({
            program: stage,
            inputs: { uSharp: source.sharp, uLow: source.low, uMean: source.mean, uWide: source.wide },
            uniforms: {
              uSize: [width, height], uSource: [source.width, source.height],
              uMiddle: [s.win.u, s.win.v], uSpan: [s.win.wide, s.win.high], uView: [view.x, view.y, view.zoom],
              uMirrored: s.wrong === 'mirrored',
              uDouble: s.wrong === 'twice', uThing: place.twice?.[0] ?? [0, 0], uReach: place.twice?.[1] ?? [1, 1], uTwice: place.twice?.[2] ?? [0, 0], uFeather: place.twice?.[3] ?? 0.01,
              uLarge: s.wrong === 'large' ? 1.8 : 1, uPart: part,
              uOther: s.wrong === 'light' ? 1 : 0,
              uPaged: paged, uCorner: place.page?.[0] ?? [0, 0], uAcross: place.page?.[1] ?? [1, 0], uDown: place.page?.[2] ?? [0, 1],
              uWriting: grainHash(spell, s.n, 46, seed, K) & 0x7fffffff,
              uFeet: spot ? [spot.x + (found.person.act === 'sits' ? 0.42 * spot.facing * spot.size : 0), spot.y - 0.005 * spot.size, spot.size] : [0, 0, 0], uFootDark: 0.55 * (found?.here ?? 1),
            },
            target,
          });
          s.paged = paged;
          const floor = withThing(target, s);
          return floorOnly ? floor : withPerson(floor, found);
        };

        const found = spotOf(who);
        const same = Boolean(last && who?.carried);
        let dream = drawStretch(now, found, last && way ? way === 'by_things' : same);
        if (last && way === 'by_things') {
          const before = drawStretch(last, null, true);
          const key = `${spell} ${n} ${width} ${height} ${gpu.generation}`;
          // From the views at the middle of the change, a moment all of it shares.
          const middle = (s) => changeAt(seed, spell, n) - changeAt(seed, spell, s.n) + (0.5 * (shutFor - changeAt(seed, spell, n))) / Math.max(gone, 1e-6);
          const mid = Math.round(1000 * middle(last)) / 1000;
          if (border?.key !== key) {
            const [a, b] = [[last, mid], [now, Math.round(1000 * middle(now)) / 1000]].map(([s, t]) => {
              const low = take(MAP_W, MAP_H, 'rgba32f');
              gpu.pass({ program: gpu.program('internal-hallucination/small', SMALL), inputs: { uImage: drawStretch(s, null, true, t) }, target: low });
              return gpu.readFloats(low);
            });
            const when = mapOf(a, b);
            const bytes = new Uint8Array(4 * MAP_W * MAP_H);
            for (let i = 0; i < when.length; i++) { for (let c = 0; c < 3; c++) bytes[4 * i + c] = Math.round(255 * clamp(a[4 * i + c], 0, 1)); bytes[4 * i + 3] = Math.round(255 * when[i]); }
            const texture = border?.texture ?? gpu.create(MAP_W, MAP_H, 'rgba8');
            gpu.upload(texture, MAP_W, MAP_H, bytes);
            border = { key, when, texture };
          }
          const [view, then] = [last.t, mid].map((t) => viewOf(seed, spell, last.n, t)).map((v) => [v.x, v.y, v.zoom]);
          const target = take(width, height, 'rgba16f');
          gpu.pass({ program: gpu.program('internal-hallucination/by-things', BY_THINGS), inputs: { uImage: before, uNext: dream, uMap: border.texture }, uniforms: { uSize: [width, height], uView: view, uThen: then, uGone: gone }, target });
          // Whoever is there is whole: they go, or come, with the part of the frame their middle is in.
          const turned = (spot) => gone > border.when[clamp(Math.floor((MAP_H * (spot.y - 0.5 * spot.size)) / height), 0, MAP_H - 1) * MAP_W + clamp(Math.floor((MAP_W * spot.x) / width), 0, MAP_W - 1)];
          const leaves = same ? null : spotOf(whoLast);
          dream = target;
          if (leaves?.spot && !turned(leaves.spot)) dream = withPerson(dream, leaves, [before, dream]);
          if (found?.spot && (same || turned(found.spot))) dream = withPerson(dream, found, [before, dream]);
        } else if (last && way) {
          const before = drawStretch(last, same ? found : spotOf(whoLast), false);
          const target = take(width, height, 'rgba16f');
          const [name, shader] = way === 'by_view' ? ['internal-hallucination/by-view', BY_VIEW] : ['internal-hallucination/by-one', BY_ONE];
          gpu.pass({ program: gpu.program(name, shader), inputs: { uImage: before, uNext: dream }, uniforms: { uSize: [width, height], uGone: smooth(gone), uWay: hashOf(seed, spell, n, 48) < 0.5 ? -1 : 1 }, target });
          dream = target;
        } else if (last) {
          const before = drawStretch(last, same ? found : spotOf(whoLast), same);
          const target = take(width, height, 'rgba16f');
          gpu.pass({ program: turn, inputs: { uImage: before, uNext: dream }, uniforms: { uSize: [width, height], uGone: gone, uSeed: grainHash(spell, n, 47, seed, K) & 0x7fffffff }, target });
          dream = same ? withPerson(target, found, [before, dream]) : target;
        }
        gpu.pass({ program: lay, inputs: { uImage: input, uDream: dream }, uniforms: { uAmount: amount }, target: output });
        temps.forEach((t) => gpu.release(t));
        Object.assign(seen, {
          spell, shutFor, stretch: now.n, place: placeAt(now.i).name, wrong: now.wrong, page: now.paged, change: gone,
          person: found?.spot ? { who: found.person.who, ordinary: found.person.ordinary, sheet: found.sheet, here: found.here, loop: found.spot.loop, build: found.person.build, act: found.person.act, from: found.person.from, carried: who.carried, x: found.spot.x, y: found.spot.y, size: found.spot.size } : null,
          thing: now.thing ? { name: now.thing.name, ...now.thingAt } : null,
          // While a change runs, who is still there of the place before it, where that is another person.
          leaving: last && !same && whoLast ? whoLast.person.who : null,
        });
      },
      dispose() { if (border) gpu.release(border.texture); border = null; },
    };
  },
};
