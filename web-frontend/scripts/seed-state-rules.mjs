/**
 * node scripts/seed-state-rules.mjs
 * Seeds cattle transport / listing rules for Haryana, UP, Punjab, Bihar.
 * Run once after deploy: MONGODB_URI=... node scripts/seed-state-rules.mjs
 */
import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/kisaanmela';

const StateRuleSchema = new mongoose.Schema({
  state: String,
  animalType: { type: String, default: null },
  rule: String,
  message: String,
  messageHi: String,
  active: { type: Boolean, default: true },
}, { timestamps: true });

const StateRule = mongoose.models.StateRule || mongoose.model('StateRule', StateRuleSchema);

const RULES = [
  // ── Haryana ──────────────────────────────────────────────────
  {
    state: 'haryana',
    animalType: 'cow',
    rule: 'block_interstate_export',
    message: 'Haryana law restricts interstate movement of cows. This listing can only be sold within Haryana. Buyers from other states cannot transport this animal.',
    messageHi: 'हरियाणा कानून के अनुसार गाय को राज्य से बाहर नहीं ले जाया जा सकता। यह लिस्टिंग केवल हरियाणा के अंदर बेची जा सकती है।',
    active: true,
  },
  {
    state: 'haryana',
    animalType: null, // all animals
    rule: 'require_purpose_declaration',
    message: 'Haryana requires sellers to declare the purpose: dairy, breeding, or farming. Slaughter trade is not permitted on KisaanMela.',
    messageHi: 'हरियाणा में पशु बेचने का उद्देश्य बताना जरूरी है: डेयरी, प्रजनन या खेती।',
    active: true,
  },

  // ── Uttar Pradesh ─────────────────────────────────────────────
  {
    state: 'up',
    animalType: 'cow',
    rule: 'require_purpose_declaration',
    message: 'UP requires purpose declaration (dairy/breeding/farming) for cattle listings. Buyer must state intended use.',
    messageHi: 'उत्तर प्रदेश में गाय की बिक्री के लिए उद्देश्य घोषित करना अनिवार्य है।',
    active: true,
  },
  {
    state: 'up',
    animalType: 'bull',
    rule: 'require_permit',
    message: 'Interstate movement of bulls from UP requires a transport permit from the local Animal Husbandry Department.',
    messageHi: 'उत्तर प्रदेश से बाहर बैल ले जाने के लिए पशुपालन विभाग से परमिट जरूरी है।',
    active: true,
  },

  // ── Punjab ────────────────────────────────────────────────────
  {
    state: 'punjab',
    animalType: null,
    rule: 'info_only',
    message: 'Punjab: No special restrictions currently. Ensure the animal has a valid health certificate for transport.',
    messageHi: 'पंजाब: फिलहाल कोई विशेष प्रतिबंध नहीं। परिवहन के लिए स्वास्थ्य प्रमाणपत्र सुनिश्चित करें।',
    active: true,
  },

  // ── Bihar ─────────────────────────────────────────────────────
  {
    state: 'bihar',
    animalType: null,
    rule: 'info_only',
    message: 'Bihar: No special restrictions currently. Buyer is responsible for obtaining transport documents.',
    messageHi: 'बिहार: फिलहाल कोई विशेष प्रतिबंध नहीं। परिवहन दस्तावेज खरीदार की जिम्मेदारी है।',
    active: true,
  },
];

async function seed() {
  await mongoose.connect(MONGODB_URI);
  console.log('Connected to MongoDB');

  for (const rule of RULES) {
    await StateRule.updateOne(
      { state: rule.state, animalType: rule.animalType, rule: rule.rule },
      { $set: rule },
      { upsert: true }
    );
    console.log(`✓ ${rule.state} — ${rule.rule} (${rule.animalType || 'all'})`);
  }

  console.log('\nAll state rules seeded.');
  await mongoose.disconnect();
}

seed().catch((e) => { console.error(e); process.exit(1); });
