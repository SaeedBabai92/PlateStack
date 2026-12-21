export const groups = {ch:'Rinta',sh:'Olkapäät',tr:'Ojentajat',ba:'Selkä',bi:'Hauikset',fo:'Kyynärvarret',ab:'Keskivartalo',gl:'Pakarat',qu:'Etureidet',ha:'Takareidet',ad:'Lähentäjät',ca:'Pohkeet',cardio:'Aerobinen'};
export const region = {chest:'ch',deltoids:'sh',biceps:'bi',triceps:'tr',abs:'ab',obliques:'ab',forearm:'fo',gluteal:'gl',quadriceps:'qu',hamstring:'ha',adductors:'ad',calves:'ca','upper-back':'ba','lower-back':'ba',trapezius:'ba'};
export const library = [
  [66,'Rintaprässi','ch','Laite','Aseta kahvat rinnan korkeudelle. Tue selkä penkkiin.','Punnerra kahvat eteen ja palauta ne rauhallisesti.','chest press rintapunnerrus'],
  [61,'Vinopenkki käsipainoilla','ch','Käsipainot','Tue selkä vinopenkkiin. Pidä painot rinnan sivuilla.','Punnerra ylös ja laske hallitusti takaisin.','incline dumbbell press db'],
  [56,'Vipunosto rinnalle','ch','Käsipainot','Asetu selinmakuulle penkille. Pidä kyynärpäät hieman koukussa.','Tuo painot kaaressa rinnan ylle. Avaa kädet takaisin hallitusti.','dumbbell fly flyes lentävä'],
  [18,'Vipunosto sivulle','sh','Käsipainot','Seiso ryhdikkäänä, painot vartalon vierellä.','Nosta kädet sivuille hallitusti ja laske rauhallisesti.','lateral raise sivuviparit'],
  [206,'Ojentajapunnerrus köydellä','tr','Talja','Tartu köyteen. Pidä olkavarret lähellä kylkiä.','Ojenna kyynärpäät ja palauta köysi hallitusti.','rope triceps pushdown ojentajatalja'],
  [42,'Penkkipunnerrus','ch','Tanko','Asetu tukevasti penkille, jalkapohjat lattialle.','Punnerra tanko rinnan päältä ylös ja laske se rauhallisesti takaisin.','bench press penkki'],
  [55,'Tasapenkki käsipainoilla','ch','Käsipainot','Tue selkä penkkiin. Aloita painot rinnan sivuilla.','Punnerra painot ylös ja palauta rauhallisesti.','db bench press'],
  [77,'Etunojapunnerrus','ch','Kehonpaino','Aseta kämmenet lattiaan ja laske rintaa käsien väliin.','Punnerra ylös vartalo suorana ja palaa rauhallisesti alas.','push up punnerrus','bw'],
  [4,'Pystypunnerrus istuen','sh','Tanko','Istu tukevasti. Pidä tankoa kasvojen edessä hartioiden tasolla.','Punnerra tanko ylös ja laske takaisin hallitusti.','military press olkapäät'],
  [205,'Ojentajapunnerrus tangolla','tr','Talja','Ota ylätaljan tangosta kiinni. Pidä olkavarret kyljissä.','Paina tanko alas ojentamalla kyynärpäät ja palauta hitaasti.','triceps pushdown'],
  [87,'Leuanveto','ba','Kehonpaino','Ota tangosta myötäote ja rauhoita heiluminen.','Vedä itseäsi kohti tankoa ja laske hallitusti alas.','pull up leuat','bw'],
  [96,'Ylätalja V-kahvalla','ba','Talja','Tue reidet pehmusteen alle ja ota kahvasta kiinni.','Vedä kahvaa kohti rintaa. Palauta kädet ylös hallitusti.','lat pulldown kapea'],
  [25,'Alataljasoutu','ba','Talja','Aseta jalat tuille ja pidä ylävartalo vakaana.','Vedä kahvaa kohti vatsaa ja palauta hallitusti.','seated cable row alatalja'],
  [103,'Selänojennus','ba','Kehonpaino','Säädä tuki lantion alapuolelle ja aseta jalat tukevasti.','Taivuta lantiosta ja nouse takaisin vartalon suoraan linjaan.','hyperextension alaselkä','bw'],
  [5,'Olankohautus','ba','Käsipainot','Pidä käsipainot sivuilla ja kädet suorina.','Kohota hartioita ja laske ne rauhallisesti alas.','shrugs epäkäs'],
  [211,'Hauiskääntö tangolla','bi','Tanko','Pidä tanko vastaotteella ja olkavarret kylkien lähellä.','Koukista kyynärpäät ilman vartalon heilautusta. Laske rauhassa.','barbell curl'],
  [224,'Hauiskääntö käsipainoilla','bi','Käsipainot','Pidä vartalo paikallaan ja olkavarret lähellä kylkiä.','Nosta painot koukistamalla kyynärpäitä ja palauta hitaasti.','dumbbell curl'],
  [257,'Hauiskääntö myötäotteella','fo','Käsipainot','Pidä kämmenet reisiä kohti ja ranteet suorassa.','Koukista kyynärpäitä ja laske painot hallitusti.','reverse curl'],
  [112,'Pakarapotku taljassa','gl','Talja','Kiinnitä nilkkaremmi ja ota tukea laitteesta.','Vie jalkaa taakse lantiosta ja palauta hallitusti. Merkitse toistot per puoli.','kickback'],
  [117,'Reidenkoukistus maaten','ha','Laite','Säädä nilkkatuki ja tue lantio alustaan.','Koukista polvia ja palauta jalat rauhallisesti.','leg curl'],
  [127,'Jalkaprässi','qu','Laite','Tue lantio ja selkä penkkiin. Aseta jalkapohjat levylle.','Paina levyä jaloilla ja palauta rauhallisesti itsellesi sopivalla liikeradalla.','leg press'],
  [142,'Reidenojennus','qu','Laite','Säädä polvet laitteen nivelakselin kohdalle.','Ojenna polvia hallitusti ja laske vastus rauhassa.','leg extension'],
  [157,'Reisien lähennys','ad','Laite','Istu selkä tuettuna ja aseta jalat pehmusteita vasten.','Tuo reisiä yhteen ja palaa hallitusti alkuun.','hip adduction'],
  [279,'Pohjenousu istuen','ca','Laite','Aseta päkiät korokkeelle ja reidet pehmusteen alle.','Nosta kantapäitä ja laske ne hitaasti.','calf raise'],
  [291,'Vatsarutistus','ab','Kehonpaino','Asetu selinmakuulle ja tue sääret penkille.','Nosta hartioita alustalta vatsalihaksilla ja laske hallitusti.','crunch','bw'],
  [113,'Kylkilankku','ab','Kehonpaino','Aseta kyynärpää olkapään alle ja tue jalat lattiaan.','Nosta lantio linjaan. Merkitse pitoaika sekunteina per puoli.','side plank','time'],
  [282, 'Pohkeet seisten', 'ca', 'Laite', 'Paina hartiat pehmusteiden alle ja aseta päkiät korokkeelle.', 'Nouse päkiöille ja laske kantapäät hitaasti.', 'Standing calf raise', 'kg'],
  [123, 'Hack-kyykky', 'qu', 'Laite', 'Tue selkä ja hartiat laitteen pehmusteisiin.', 'Koukista polvia hallitusti ja työnnä itsesi takaisin ylös.', 'Hack squat', 'kg'],
  [99, 'Maastaveto', 'ba', 'Tanko', 'Tartu tankoon läheltä sääriä. Jännitä keskivartalo.', 'Nouse seisomaan tanko lähellä vartaloa ja laske se takaisin alas.', 'Barbell deadlift', 'kg'],
  [143, 'Jalkaprässi kapealla', 'qu', 'Laite', 'Aseta jalat kapeaan asentoon jalkalevylle. Pidä selkä tuettuna.', 'Paina levyä jalkapohjilla ja palauta rauhallisesti.', 'Narrow stance leg press', 'kg'],
  [216, 'Hauiskääntö köydellä taljassa', 'bi', 'Talja', 'Pidä alataljan köyden päistä kiinni peukalot ylöspäin.', 'Koukista kyynärpäät ja laske köysi hitaasti.', 'Cable rope hammer curl', 'kg'],
  [78, 'Penkkipunnerrus Smith-laitteessa', 'ch', 'Laite', 'Aseta penkki niin, että Smith-tanko on rinnan kohdalla. Säädä turvarajat.', 'Punnerra ylös ja laske tanko rauhallisesti rinnalle.', 'Smith machine bench press', 'kg'],
  [62, 'Vipunostot rinnalle vinopenkissä', 'ch', 'Käsipainot', 'Tue selkä vinopenkkiin ja pidä kyynärpäät hieman koukussa.', 'Tuo käsipainot kaaressa yhteen rinnan yläpuolelle ja avaa kädet takaisin.', 'Incline dumbbell fly', 'kg'],
  [172, 'Dippipunnerrus', 'tr', 'Kehonpaino', 'Ota tukeva ote nojapuista. Koukista kyynärpäitä hallitusti.', 'Punnerra itsesi takaisin ylös.', 'Triceps dip', 'bw'],
  [90, 'Leuanveto kapealla', 'ba', 'Kehonpaino', 'Ota tangosta kapea ote ja rauhoita heiluminen.', 'Vedä itseäsi kohti tankoa ja laskeudu hitaasti.', 'Close grip chin-up', 'bw'],
  [227, 'Hammer-kääntö käsipainoilla tasatahtiin', 'bi', 'Käsipainot', 'Pidä käsipainot vartalon vierellä kämmenet vastakkain.', 'Koukista molemmat kyynärpäät yhtä aikaa ja laske painot rauhassa.', 'Dumbbell hammer curl', 'kg'],
  [81, 'Smith-vinopenkkipunnerrus', 'ch', 'Laite', 'Asetu vinopenkille Smith-tangon alle ja säädä turvarajat.', 'Punnerra tanko ylös ja laske se takaisin rinnan yläosalle.', 'Smith machine incline press', 'kg'],
  [239, 'Scott-hauiskääntö', 'bi', 'Tanko', 'Tue olkavarret Scott-penkin pehmusteeseen ja tartu tankoon vastaotteella.', 'Koukista kyynärpäät ja palauta tanko hallitusti.', 'Barbell preacher curl', 'kg'],
  [124, 'Smith-kyykky', 'qu', 'Laite', 'Asetu Smith-tangon alle ja säädä turvarajat. Tue tanko yläselkään.', 'Laskeudu kyykkyyn hallitusti ja nouse takaisin ylös.', 'Smith machine squat', 'kg'],
  [16, 'Pystysoutu käsipainoilla', 'sh', 'Käsipainot', 'Pidä käsipainoja reisien edessä.', 'Vedä painoja ylöspäin kyynärpäät edellä ja laske rauhallisesti.', 'Dumbbell upright row', 'kg'],
  [273, 'Pohkeet jalkaprässissä', 'ca', 'Laite', 'Aseta päkiät levyn alareunalle ja pidä polvien kulma vakaana.', 'Työnnä levyä päkiöillä ja palauta nilkat hitaasti.', 'Leg press calf raise', 'kg'],
  [226, 'Hauiskääntö mutkatangolla', 'bi', 'Tanko', 'Ota mutkatangon viistoista kohdista kiinni vastaotteella.', 'Nosta tankoa koukistamalla kyynärpäitä ja laske rauhallisesti.', 'EZ bar curl', 'kg'],
  [119, 'Reidenkoukistus istuen', 'ha', 'Laite', 'Säädä reisituki ja aseta nilkat rullan päälle.', 'Koukista polvia ja palauta jalat hitaasti.', 'Seated leg curl', 'kg'],
  [13, 'Pystysoutu Smith-laitteessa', 'sh', 'Laite', 'Seiso Smith-tangon takana tanko reisien edessä.', 'Vedä tankoa ylöspäin kyynärpäät edellä ja laske rauhallisesti.', 'Smith machine upright row', 'kg'],
  [8, 'Vipunosto eteen taljassa', 'sh', 'Talja', 'Ota alataljan kahva yhteen käteen ja pidä vartalo vakaana.', 'Nosta käsi etukautta hartian tasolle ja laske rauhassa.', 'Cable front raise', 'kg'],
  [43, 'Vinopenkkipunnerrus tangolla', 'ch', 'Tanko', 'Tue selkä vinopenkkiin ja jalat lattiaan.', 'Punnerra tanko rinnan yläosalta ylös ja laske hallitusti.', 'Incline barbell press', 'kg'],
  [245, 'Spider curl', 'bi', 'Tanko', 'Tue rinta penkkiin ja anna olkavarsien olla pystysuorassa.', 'Koukista kyynärpäät ja laske tanko rauhallisesti.', 'Barbell spider curl', 'kg'],
  [145, 'Hack-kyykky kapealla jalka-asennolla', 'qu', 'Laite', 'Aseta jalat kapeaan asentoon. Pidä selkä laitteen pehmustetta vasten.', 'Koukista polvia hallitusti ja työnnä itsesi ylös.', 'Narrow stance hack squat', 'kg'],
  [217, 'Scott-kääntö alataljassa', 'bi', 'Talja', 'Tue olkavarret Scott-penkkiin ja ota kiinni alataljan tangosta.', 'Vedä tankoa ylös koukistamalla kyynärpäitä. Palauta hitaasti.', 'Cable preacher curl', 'kg'],
  [295, 'Vatsarutistus jumppapallon päällä', 'ab', 'Kehonpaino', 'Tue selkä jumppapalloon ja aseta jalat tukevasti lattialle.', 'Kohota ylävartaloa vatsalihaksilla ja laske rauhallisesti.', 'Stability ball crunch', 'bw'],
  [219, 'Hauiskääntö tangolla kapealla otteella', 'bi', 'Tanko', 'Pidä tankoa vastaotteella kädet hartioita kapeammalla.', 'Koukista kyynärpäät ilman vartalon heilautusta ja laske tanko.', 'Close grip barbell curl', 'kg'],
  [188, 'Etunojapunnerrus kapealla', 'tr', 'Kehonpaino', 'Aseta kämmenet lähelle toisiaan. Laske rinta kohti lattiaa kyynärpäät lähellä kylkiä.', 'Punnerra ylös vartalo suorana.', 'Close grip push-up', 'bw'],
  [250, 'Hauiskääntö tangolla leveällä otteella', 'bi', 'Tanko', 'Pidä tankoa vastaotteella kädet hartioita leveämmällä.', 'Koukista kyynärpäät ja laske tanko hallitusti.', 'Wide grip barbell curl', 'kg'],
  [15, 'Pystysoutu taljassa', 'sh', 'Talja', 'Ota alataljan tangosta myötäote ja pidä se reisien edessä.', 'Vedä tankoa ylöspäin kyynärpäät edellä ja laske hitaasti.', 'Cable upright row', 'kg'],
  [223, 'Hauiskääntö käsipainoilla vuorotahtiin', 'bi', 'Käsipainot', 'Pidä käsipainot vartalon vierellä.', 'Koukista yksi kyynärpää kerrallaan. Laske paino ja vaihda puolta.', 'Alternating dumbbell curl', 'kg'],
  [49, 'Penkkipunnerrus kapealla otteella', 'tr', 'Tanko', 'Asetu penkille ja tartu tankoon tavallista kapeammalla otteella.', 'Punnerra ylös ja laske hallitusti kyynärpäät lähellä kylkiä.', 'Close grip bench press', 'kg'],
  [29, 'T-kulmasoutu', 'ba', 'Laite', 'Asetu tangon päälle hajareisin ja kallistu lantiosta eteen. Tartu kahvoihin.', 'Vedä kahvat kohti vatsaa ja laske rauhallisesti.', 'T-bar row', 'kg'],
  [236, 'Scott-kääntö koneessa', 'bi', 'Laite', 'Tue olkavarret pehmusteeseen ja tartu kahvoihin.', 'Koukista kyynärpäät ja palauta paino hallitusti.', 'Machine preacher curl', 'kg'],
  [189, 'Ojentajapunnerrus taljassa vastaotteella', 'tr', 'Talja', 'Tartu ylätaljan tankoon kämmenet ylöspäin. Pidä olkavarret kyljissä.', 'Paina tanko alas ojentamalla kyynärpäät ja palauta hitaasti.', 'Reverse grip triceps pushdown', 'kg'],
  [122, 'Takakyykky tangolla', 'qu', 'Tanko', 'Tue tanko yläselkään ja pidä jalkapohjat alustalla.', 'Nouse kyykystä seisomaan ja laskeudu hallitusti.', 'Barbell back squat', 'kg'],
  [92, 'Pullover taljassa', 'ba', 'Talja', 'Tartu ylätaljan tankoon ja pidä kyynärpäät hieman koukussa.', 'Vedä tanko reisille kyynärpäiden kulmaa muuttamatta. Palaa rauhallisesti.', 'Straight arm cable pulldown', 'kg'],
].map(([id, name, g, eq, one, two, alias, type = 'kg']) =>
  ({ id, name, g, eq, one, two, alias, type }));

const groupLabels = {
  ch: 'Chest', sh: 'Shoulders', tr: 'Triceps', ba: 'Back', bi: 'Biceps', fo: 'Forearms',
  ab: 'Core', gl: 'Glutes', qu: 'Quads', ha: 'Hamstrings', ad: 'Adductors', ca: 'Calves',
  cardio: 'Cardio',
};

const equipmentLabels = {
  Laite: 'Machine', Käsipainot: 'Dumbbells', Talja: 'Cable', Tanko: 'Barbell',
  Kehonpaino: 'Body weight', Käsipaino: 'Dumbbell', Kahvakuula: 'Kettlebell',
  Kuminauha: 'Resistance band', Muu: 'Other',
};

const english = {
  282: ['Standing calf raise', 'Rest your shoulders under the pads with the balls of your feet on the platform.', 'Lift your heels, then lower slowly.'],
  123: ['Hack squat', 'Rest your back and shoulders against the pads.', 'Bend your knees under control and press back up.'],
  99: ['Barbell deadlift', 'Grip the bar close to your shins and brace your core.', 'Stand up with the bar close to your body and lower it under control.'],
  143: ['Narrow stance leg press', 'Place your feet close together on the platform and support your back.', 'Press the platform away and return slowly.'],
  216: ['Cable rope hammer curl', 'Hold the ends of the low cable rope with your thumbs up.', 'Bend your elbows and lower the rope slowly.'],
  78: ['Smith machine bench press', 'Position the bench under the bar at chest level. Set the safety stops.', 'Press up and lower the bar slowly to your chest.'],
  62: ['Incline dumbbell fly', 'Lie on an incline bench, keeping a slight bend in your elbows.', 'Bring the weights together in an arc over your chest and open your arms slowly.'],
  172: ['Triceps dip', 'Grip the parallel bars firmly and bend your elbows under control.', 'Press yourself back up.'],
  90: ['Close grip chin-up', 'Grip the bar with your hands close together and steady your body.', 'Pull yourself toward the bar and lower slowly.'],
  227: ['Dumbbell hammer curl', 'Hold the dumbbells at your sides with your palms facing each other.', 'Bend both elbows together and lower slowly.'],
  81: ['Smith machine incline press', 'Set the incline bench under the Smith bar and adjust the safety stops.', 'Press up and lower the bar toward your upper chest.'],
  239: ['Barbell preacher curl', 'Rest your upper arms on the preacher pad and take an underhand grip.', 'Curl the bar up and lower under control.'],
  124: ['Smith machine squat', 'Set the safety stops and position the bar across your upper back.', 'Squat down under control and return to standing.'],
  16: ['Dumbbell upright row', 'Hold the dumbbells in front of your thighs.', 'Lead with your elbows as you pull upward, then lower slowly.'],
  273: ['Leg press calf raise', 'Place the balls of your feet near the bottom of the platform. Keep your knee angle steady.', 'Press through the balls of your feet and lower slowly.'],
  226: ['EZ bar curl', 'Grip the angled sections of the EZ bar with palms up.', 'Bend your elbows to raise the bar and lower slowly.'],
  119: ['Seated leg curl', 'Adjust the thigh pad and rest your ankles on the roller.', 'Bend your knees and slowly return.'],
  13: ['Smith machine upright row', 'Stand with the Smith bar in front of your thighs.', 'Lead with your elbows as you pull up and lower slowly.'],
  8: ['Cable front raise', 'Hold a low pulley handle in one hand and keep your torso steady.', 'Raise your hand forward to shoulder height and lower slowly.'],
  43: ['Incline barbell press', 'Support your back on the incline bench and plant both feet.', 'Press the bar from your upper chest and lower under control.'],
  245: ['Barbell spider curl', 'Rest your chest against the bench with upper arms vertical.', 'Curl the bar and lower it slowly.'],
  145: ['Narrow stance hack squat', 'Place your feet close together with your back against the pad.', 'Bend your knees under control and press back up.'],
  217: ['Cable preacher curl', 'Rest your upper arms on the pad and grip the low cable bar.', 'Bend your elbows to lift the bar, then lower slowly.'],
  295: ['Stability ball crunch', 'Rest your back on the ball and plant your feet firmly on the floor.', 'Lift your upper body using your abdominals and lower slowly.'],
  219: ['Close grip barbell curl', 'Hold the bar palms up with your hands narrower than your shoulders.', 'Bend the elbows without swinging and lower the bar.'],
  188: ['Close grip push-up', 'Place your hands close together. Lower your chest with elbows tucked in.', 'Press up with your body in a straight line.'],
  250: ['Wide grip barbell curl', 'Hold the bar palms up with your hands wider than your shoulders.', 'Bend your elbows and lower the bar under control.'],
  15: ['Cable upright row', 'Take an overhand grip on the low cable bar in front of your thighs.', 'Lead with your elbows as you pull upward, then lower slowly.'],
  223: ['Alternating dumbbell curl', 'Hold the weights at your sides.', 'Curl one dumbbell at a time. Lower it and switch sides.'],
  49: ['Close grip bench press', 'Lie on a bench and take a narrower grip than usual.', 'Press up and lower the bar with elbows tucked in.'],
  29: ['T-bar row', 'Straddle the bar and hinge forward from the hips. Grip the handles.', 'Row toward your abdomen and lower slowly.'],
  236: ['Machine preacher curl', 'Rest your upper arms on the pad and grip the handles.', 'Bend your elbows and lower the weight under control.'],
  189: ['Reverse grip triceps pushdown', 'Grip the cable bar palms up with your elbows at your sides.', 'Straighten your elbows to press down and return slowly.'],
  122: ['Barbell back squat', 'Rest the bar across your upper back and keep both feet planted.', 'Stand up from the squat and lower under control.'],
  92: ['Straight arm cable pulldown', 'Grip the overhead cable bar with elbows slightly bent.', 'Pull the bar toward your thighs without changing the elbow angle. Return slowly.'],
  66: ['Chest press', 'Adjust the handles to chest height and rest your back against the pad.', 'Press forward and return slowly.'],
  61: ['Incline dumbbell press', 'Sit back against the incline bench with the weights beside your chest.', 'Press up and lower the weights under control.'],
  56: ['Dumbbell fly', 'Lie on the bench with a slight bend in your elbows.', 'Bring the weights together above your chest in an arc and slowly open your arms.'],
  18: ['Lateral raise', 'Stand tall with the dumbbells at your sides.', 'Raise your arms out to the sides, then lower slowly.'],
  206: ['Rope triceps pushdown', 'Hold the rope and keep your upper arms close to your sides.', 'Straighten your elbows and let the rope rise under control.'],
  42: ['Bench press', 'Lie on a flat bench with your feet planted.', 'Press the bar up from your chest and lower slowly.'],
  55: ['Flat dumbbell press', 'Lie back on a flat bench with the weights beside your chest.', 'Press up and lower the weights under control.'],
  77: ['Push-up', 'Plant your palms on the floor and lower your chest between your hands.', 'Push up with your body in a straight line and lower slowly.'],
  4: ['Seated barbell shoulder press', 'Sit upright with the bar in front of you at shoulder level.', 'Press overhead and lower the bar slowly.'],
  205: ['Bar triceps pushdown', 'Grasp the cable bar and keep your upper arms at your sides.', 'Press the bar down by straightening your elbows. Return slowly.'],
  87: ['Pull-up', 'Use an overhand grip and steady your body.', 'Pull yourself toward the bar and lower under control.'],
  96: ['V-bar lat pulldown', 'Secure your thighs under the pad and grip the handle.', 'Pull it toward your chest, then extend your arms slowly.'],
  25: ['Seated cable row', 'Plant your feet on the supports and keep your torso steady.', 'Pull the handle toward your abdomen and return slowly.'],
  103: ['Back extension', 'Position the pad below your hips and secure your feet.', 'Hinge at the hips and return until your body is straight.'],
  5: ['Dumbbell shrug', 'Hold the weights at your sides with straight arms.', 'Raise your shoulders and lower slowly.'],
  211: ['Barbell curl', 'Take an underhand grip and keep your upper arms close to your sides.', 'Bend your elbows without swinging your torso. Lower slowly.'],
  224: ['Dumbbell curl', 'Keep your torso still and upper arms beside your body.', 'Curl the weights up and lower slowly.'],
  257: ['Reverse dumbbell curl', 'Face your palms toward your thighs and keep your wrists straight.', 'Bend your elbows and lower the weights under control.'],
  112: ['Cable kickback', 'Secure the ankle strap and hold the machine for support.', 'Extend your hip to move your leg back. Return slowly. Log reps per side.'],
  117: ['Lying leg curl', 'Adjust the ankle roller and keep your hips on the pad.', 'Bend your knees and lower slowly.'],
  127: ['Leg press', 'Rest your hips and back against the pad and place your feet flat on the platform.', 'Press the platform away and return through a comfortable range.'],
  142: ['Leg extension', 'Align your knees with the pivot of the machine.', 'Straighten your knees and lower the weight slowly.'],
  157: ['Hip adduction', 'Sit back and place your legs against the pads.', 'Bring your thighs together and return slowly.'],
  279: ['Seated calf raise', 'Place the balls of your feet on the platform with your thighs under the pad.', 'Raise your heels and lower slowly.'],
  291: ['Crunch', 'Lie on your back with your lower legs on a bench.', 'Lift your shoulders using your abdominals and lower slowly.'],
  113: ['Side plank', 'Place your elbow under your shoulder and support yourself on your feet.', 'Lift your hips to form a straight line. Log seconds per side.'],
};

export function groupName(group, language) {
  if (group === 'other') return language === 'en' ? 'Other' : 'Muu';
  return (language === 'en' ? groupLabels[group] : groups[group]) || group || '';
}

export function equipmentName(value, language) {
  return (language === 'en' ? equipmentLabels[value] : '') || value || '';
}

// Keep the names of imported and user-defined variants intact.
export function exerciseName(exercise, language) {
  const label = language === 'en' && english[exercise.id]?.[0];
  return label || exercise.name || '';
}

export function instructionsFor(exercise, language) {
  const illustration = exercise.art || exercise.id;
  const translation = language === 'en' && english[illustration];
  if (translation) return translation.slice(1);
  const source = library.find(entry => entry.id === Number(illustration)) || exercise;
  return [source.one, source.two];
}
