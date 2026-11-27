# Speak Up: AAC product validation (researched 2026-11-26)

Method: firecrawl search and scrape. Reddit is blocked, so no Reddit threads were read directly. Every claim has a URL. Anything without a URL is marked **assumption** or **unverified**. Where sources conflict, both numbers are shown.

---

## 0. Verdict snapshot

- **Beachhead:** adults with ALS/MND who are literate with intact cognition, still able to use eye gaze, a switch, or a keyboard, and who are early to mid disease. The caregiver is the co-user and the SLP is the gatekeeper.
- **Product verdict: 3 of 5.** The pain is real and large, and the idea is research-validated (Google SpeakFaster). But there are four problems:
  1. A real consumer LLM-AAC app (Cognixion Speakprose) is being shut down, which is a warning about the business.
  2. Gemini Nano in Chrome is desktop-only.
  3. Funding runs through dedicated devices.
  4. The authorship ethics need design care.
- **Hackathon verdict: 4 of 5.** The demo story is strong, and the idea is a clear extension of the Chrome AI challenge winner (which does not appear to listen to the partner).

---

## 1. PAIN

### 1.1 Population

| Fact | Number | Source |
|---|---|---|
| US people using AAC | more than 2 million (ASHA information, as quoted) | https://www.nidcd.nih.gov/directory/united-states-society-augmentative-and-alternative-communication-ussaac ; https://www.instagram.com/p/DYrmS-5E0dO/ |
| US people who may benefit from AAC | about 5 million (researcher estimates) | https://autismspectrumnews.org/its-never-too-late-to-communicate-increasing-communication-access-for-adults-with-intellectual-disabilities-and-autism/ |
| Global AAC users | 50 million (ISAAC infographic) | https://isaac-online.org/wp-content/uploads/AAC18-0012_Infographic_FINAL.pdf |
| Global people who may benefit | about 97 million (cited in an HCI paper) | https://arxiv.org/html/2503.17479v1 |
| Estimates are misaligned | NASEM notes under-counting because of clinician and population mismatches | https://www.ncbi.nlm.nih.gov/books/NBK453284/ |
| ALS, US prevalence | about 5.0 per 100,000 in 2014 (CDC registry) | https://stacks.cdc.gov/view/cdc/53449/cdc_53449_DS1.pdf |
| ALS, US case count | about 32,893 in 2022, projected over 36,000 by 2030 (social-media post relaying CDC; weaker source) | https://www.facebook.com/NOLAnews/posts/first-findings-for-state-level-als-data-released-how-does-louisiana-compare-http/1444734241015982/ |
| ALS, share who lose functional speech | 80 to 95% (some say about 95% in the Nebraska database) | https://pmc.ncbi.nlm.nih.gov/articles/PMC3096454/ ; https://targetals.org/news/how-als-affects-speech/ |
| Aphasia, US | about 2 million living with it, about 180,000 new cases per year | https://www.nidcd.nih.gov/health/aphasia ; https://aphasia.org/faq/ |
| Laryngeal cancer, US | 12,290 new cases in 2026, 3,960 deaths (the share ending in laryngectomy is **unverified**) | https://seer.cancer.gov/statfacts/html/laryn.html |
| ICU, intubation or tracheostomy | about 40% of ICU patients | https://cyprusjmedsci.com/article/10.4274/cjms.2025.2025-28 |
| ICU, ventilated and able to communicate | 53.9% of 2,671 ventilated patients met basic communication criteria and could benefit from assistive tools | https://news.osu.edu/more-than-half-of-icu-patients-on-ventilators-have-the-ability-to-communicate/ |
| ICU, difficulty communicating | 98% of ventilated patients reported it (second-hand citation inside a nursing paper) | https://www.mdpi.com/2039-4403/15/11/404 |
| Laryngectomy or tracheostomy, aphonic patients | 89% reported difficulty communicating before using augmentative technology | https://pubmed.ncbi.nlm.nih.gov/34060949/ |

### 1.2 The communication-rate gap (primary sources)

| Source | AAC rate | Speech rate | URL |
|---|---|---|---|
| Trnka et al., ACL 2007 (word prediction and rate) | usually under 10 wpm | 150 to 200 wpm | https://aclanthology.org/N07-2044.pdf |
| Google SpeakFaster (Cai et al., 2024, PMC) | 8 to 10 wpm | not stated in the extract | https://research.google/blog/speakfaster-revolutionizing-communication-for-people-with-severe-motor-impairments/ ; https://pmc.ncbi.nlm.nih.gov/articles/PMC11530652/ |
| Valencia et al., CHI 2023 (12 adult AAC users) | 3 to 20 wpm | 100 to 140 wpm | https://discovery.ucl.ac.uk/10185220/1/3544548.3581560.pdf |
| Xu et al., 2025 | 1 to 25 wpm | 150 to 200 wpm | https://arxiv.org/html/2503.17479v1 |

Working figure for pitch material: **about 8 to 10 wpm versus 150 to 200 wpm, which is under 10% of speech speed.** The Trnka paper is the cleanest citable primary. The commonly repeated "8 to 10 wpm" also appears on Wikipedia, which is a weak source: https://en.wikipedia.org/wiki/Augmentative_and_alternative_communication

### 1.3 Voice-of-user and SLP evidence

- **Valencia et al., CHI 2023.** A user said that sometimes they do not initiate conversations because they lack the energy to type a lot and cannot answer fast enough. The same user said suggestions would let them socialize more and cut frustration. The 12 participants were adult AAC users (eye gaze, switch, direct selection; CP, apraxia, degenerative illness, autism). https://discovery.ucl.ac.uk/10185220/1/3544548.3581560.pdf
- **UK AAC evidence base (Enderby 2013).** A user is quoted as too slow to keep the thread of a conversation when two people are talking. This is a search snippet and not read in full. https://eprints.whiterose.ac.uk/id/eprint/76406/1/2013_AAC_Evidence_Base_Beyond_the_Anecdote.pdf
- **Xu et al., 2025.** The slow pace causes confusion because the partner does not know when the user is typing, so they do not know when to wait. The paper is based on 3 SLPs in a focus group and 1 SLP interview. https://arxiv.org/html/2503.17479v1
- **SpeakFaster lab results.** The single ALS eye-gaze user was 61.3% faster in the scripted phase (p = 0.011) and 46.4% faster in the unscripted phase (p = 0.43, not significant). The ALS validation covered two eye-gaze typists. https://research.google/blog/speakfaster-revolutionizing-communication-for-people-with-severe-motor-impairments/
- **Insurance hassle (anecdote).** A parent in a Facebook support group describes a medical-necessity letter submitted over two years earlier with no response. This is an anecdote and I did not read it in full. https://www.facebook.com/groups/7549403195082900/posts/10029992997023895/
- **Reddit.** Blocked on firecrawl, so no direct Reddit quotes. I recommend a manual pass of r/ALS, r/AAC and r/Aphasia as a next step.

### 1.4 Abandonment: the "30 to 50%" claim is NOT verified for AAC

- Phillips and Zhao (1993) is the primary source. It found **29.3% of all assistive devices were completely abandoned** across all assistive technology, not AAC specifically. Abandonment was highest in year 1 and after year 5. https://pubmed.ncbi.nlm.nih.gov/10171664/
- An AAC-specific thesis (Johnson 2008) found 96% accepted AAC and 4% rejected it. The sample is small and unverified. https://scholars.unh.edu/cgi/viewcontent.cgi?article=1384&context=thesis
- Vendor and blog claims conflict, and none is a primary source: "8 to 30%" (https://littlewords.ai/blog/aac-device-abandonment-why-it-happens-and-how-to-prevent-it), "30 to 40% in a year" (https://alamoat.com/why-training-and-support-are-crucial-for-success-with-aac-devices-a-commitment-to-empowering-voices/), "as many as three out of five" (https://www.medbridge.com/blog/beating-the-odds-in-aac-device-abandonment).
- **Recommendation:** do not claim "30 to 50% abandon AAC". Say "about 29% of assistive devices are abandoned (Phillips and Zhao 1993)" and stay vague on AAC-specific rates.

### 1.5 Cost and insurance

- Dedicated speech-generating devices run about $6,200 to $9,000 (retailer blog): https://usaspeechtablets.com/blogs/news/how-much-aac-devices-cost?srsltid=AYCX9vLb8fOF7h3sgutOcN0VkpSeeuV4w2yuN9gu2299NGq8ynWL00L-. A second range is $5,500 to $8,500 for high-end dedicated devices (https://littlewords.ai/blog/aac-device-price). Both are vendor-blog sources.
- Medicare beneficiaries typically pay 20% after the Part B deductible: https://littlewords.ai/blog/aac-device-price
- Medicare improper-payment rate for SGDs is 18.1%, driven by documentation: https://www.cms.gov/training-education/medicare-learning-networkr-mln/compliance/medicare-provider-compliance-tips/speech-generating-devices
- Medicare coverage has a history of back-and-forth: https://medicareadvocacy.org/sgds-and-telehealth/ ; https://lesturnerals.org/advocacy/speech-generating-devices-centers-medicare-medicaid/

### 1.6 Segment scoring

Criteria: how sharp and frequent the pain is, whether the user is literate with intact cognition, whether they would accept AI suggestions, and whether someone will pay.

| Segment | Pain sharpness and frequency | Literate and cognitively intact | Accepts AI suggestions | Verdict |
|---|---|---|---|---|
| **ALS/MND** | Severe. Progressive. 80 to 95% lose speech. Eye-gaze typing is 8 to 10 wpm. | Yes (cognition mostly preserved, though a minority have frontotemporal changes, **assumption**) | Strong evidence from SpeakFaster. Caregivers also want it. | **Beachhead** |
| Laryngectomy | Acute after surgery. Typing is fast with intact hands. | Yes | Likely, but the gap is smaller because they type at normal speed (**assumption**) | Secondary |
| ICU / intubated | Very sharp but temporary. Patients are often too ill or sedated. Needs nurse workflow and institutional sale. | Mixed | Unknown | Later, institutional |
| Aphasia after stroke | Large population (about 2M). But language impairment itself, so text-suggestion UX is harder. | No (language impaired) | Mixed | Out of scope for v1 |
| Cerebral palsy / autism (esp. children) | Large | Often symbol-based, not text-literate | The IEP team decides, and loss of authorship is the main worry (https://blog.aieducator.tools/posts/ai-tools-for-aac-users) | Out of scope |
| Parkinson's | Moderate. Many still speak with low volume. | Yes | Unknown | Out of scope |

**Recommend ONE beachhead: adults with ALS/MND, early to mid stage, who can still use eye gaze, a switch, or a keyboard, and who are text-literate.**

Reasons:
1. The pain is hard to exaggerate: 8 to 10 wpm versus 150 to 200 wpm (https://aclanthology.org/N07-2044.pdf).
2. Cognition is preserved (**assumption**), and 80 to 95% eventually need AAC (https://pmc.ncbi.nlm.nih.gov/articles/PMC3096454/).
3. There is peer-reviewed validation that LLMs plus partner-turn context speed up eye-gaze users (https://pmc.ncbi.nlm.nih.gov/articles/PMC11530652/).
4. ALS clinics concentrate patients and SLPs in one place.
5. The disease is progressive, so a personal profile or voice bank built early pays off later. That makes the SLP/caregiver cloud authoring side genuinely valuable.

**Out of scope for v1:** children, symbol-based and non-literate users, aphasia, ICU wards (as a sales motion), cognitively impaired users, and Parkinson's.

---

## 2. COMPETITORS

### 2.1 Table

"Partner-speech reply prediction" means the app listens to the other person and proposes replies. "Offline" is marked unverified where no vendor page said so.

| Product | Price | Platform | Partner-speech reply prediction | Offline | Privacy | Source |
|---|---|---|---|---|---|---|
| Proloquo2Go | $249.99 (US App Store, Aug 2026) or $299.99 (vendor page, Nov 2026); Mac $149.99; fixed-term licenses also listed | iOS, Mac, watchOS | No AI advertised on pages checked | Unverified | Says it collects no conversation data for analytics | https://littlewords.ai/blog/best-speech-therapy-apps ; https://blog.aieducator.tools/posts/ai-tools-for-aac-users |
| Proloquo4Text | Not retrieved (**unverified**) | iOS (**assumption**) | Unverified | Unverified | Unverified | Listed in https://www.health.qld.gov.au/__data/assets/pdf_file/0032/1475753/iOS-AAC-apps.pdf |
| TD Snap (Tobii Dynavox) | Free download; speech output $9.99/month after a 1-month trial; modules about £4.99/month | iPad, Windows | No. Neural-network prediction, "not generative AI" | Unverified (blog says cloud neural voices are part of the product) | Says it never trains shared AI models on customer data; retains data 1 to 5 years | https://talaaac.com/td-snap-vs-proloquo2go ; https://www.pictalk.org/en/article/aac-apps-2026-comparison/ ; https://blog.aieducator.tools/posts/ai-tools-for-aac-users |
| Tobii Dynavox dedicated (I-Series, Navio) | about $6,200 to $9,000 (retailer blog) | Windows or iOS hardware | Not found | Not stated | See above | https://usaspeechtablets.com/blogs/news/how-much-aac-devices-cost?srsltid=AYCX9vLb8fOF7h3sgutOcN0VkpSeeuV4w2yuN9gu2299NGq8ynWL00L- ; https://www.tobiidynavox.com/ |
| TouchChat HD / WordPower | $149.99 (littlewords), $299.99 (aieducator), $74.99 (myvoice). **Sources conflict.** | iOS | None advertised | Unverified | Says no data collected from Apple Intelligence features | https://littlewords.ai/blog/best-speech-therapy-apps ; https://myvoiceapp.org/blog/best-aac-apps-2026/ ; https://blog.aieducator.tools/posts/ai-tools-for-aac-users |
| Grid (Smartbox) | £9.99/month or £299.99 on iPad; Grid 3 about £550 ex VAT | Windows, iPad | No. Has Smart Prompt (board design), Fix (spelling/abbreviation), ElevenLabs voices | Unverified | Unverified | https://www.pictalk.org/en/article/aac-apps-2026-comparison/ ; https://blog.aieducator.tools/posts/ai-tools-for-aac-users |
| Avaz | £7.99/month, £90.99/year or £199.99 lifetime | iOS (**assumption**) | Unverified | Unverified | Unverified | https://www.pictalk.org/en/article/aac-apps-2026-comparison/ |
| Cboard | Free and open source; Pro $8/month or $79/year | Web, Android, iOS | No. AI Builder drafts boards from a typed prompt | Offline listed for Chrome desktop and Android | Unverified | https://blog.aieducator.tools/posts/ai-tools-for-aac-users ; https://inclusivespeak.com/compare/inclusivespeak-vs-cboard |
| Predictable | Not retrieved | iOS (**assumption**) | Unverified | Unverified | Unverified | Mentioned with voice options in the Queensland iOS list above |
| LAMP Words for Life | Not retrieved | iOS (**assumption**) | Unverified | Unverified | Unverified | Same Queensland list |
| Speech Assistant AAC | Not researched | Unverified | Unverified | Unverified | Unverified | n/a |
| Apple Live Speech / Personal Voice | Free, built into iOS (**assumption on cost**) | iPhone, iPad | No to my knowledge (**unverified**); types text and speaks it | Unverified | Unverified | https://interestingengineering.com/innovation/apple-introduces-personal-voice-feature-speech-impaired-individuals (voice cloning in about 15 min per a Reddit snippet) |
| Google Project Relate | Unknown. It transcribes atypical speech and can speak for the user. | Android | Not reply prediction | Unverified | Unverified | https://www.speechtechmag.com/Articles/News/Speech-Technology-News/Google-Looks-to-the-Disabled-to-Train-Speech-Algorithms-150441.aspx (a 2021-era article; current status **unverified**) |
| Google "Look to Speak" | Free (**assumption**) | Android | No. Eye-gaze selection of phrases from a list. | Unverified | Unverified | https://g3ict.org/headlines/google-develops-app-to-enable-persons-with-motor-impairment-communicate-with-eye-gaze-technology |
| Voiceitt | Not retrieved | Web app (iOS app replaced and unsupported) | No. Speech recognition for atypical speech | Unverified | Unverified | https://www.facebook.com/groups/assistive.technology.group/posts/7226456890742713/ |
| Cognixion Speakprose (iPad, AI AAC) | Subscription | iPad | LLM-based. Reply prediction from partner speech **unverified** | Unverified | Unverified | https://www.cognixion.com/speakprose |
| Cognixion Axon-R / ONE | Contact sales. Research-use device. | AR headset with EEG | AI-assisted BCI; part of an NIH-funded study of 30 adults | n/a | n/a | https://axon-r.cognixion.com/purchaseaxon-r ; https://www.neurofounders.co/articles/cognixion-launches-study-of-non-invasive-assistive-bci |
| Google SpeakFaster (research) | Not a product (**assumption**) | Eye-gaze text entry | **Yes, in research.** Uses the partner's turn as context. | n/a | n/a | https://research.google/blog/speakfaster-revolutionizing-communication-for-people-with-severe-motor-impairments/ |
| KWickChat (research) | n/a | n/a | Research; about 71% keystroke reduction (cited, not read) | n/a | n/a | via https://arxiv.org/html/2503.17479v1 |
| Chrome AI Challenge 2025 "AAC Board AI" | Free web app | Web (Chrome) | **Not found** on the pages read. Proofread, rephrase, translate. | Yes, local-first | On-device | https://developer.chrome.com/blog/ai-challenge-winners-2025 ; https://googlechromeai2025.devpost.com/project-gallery |
| Spoken (spokenaac.com), Ma-Talk AI | Unverified | Unverified | Unverified | Unverified | Unverified | https://spokenaac.com/ ; https://www.reddit.com/r/ABA/comments/1ngs2ef/a_new_resource_aipowered_aac_app_looking_for/ (snippet only) |

### 2.2 Key competitive observations

1. **Incumbents are cautious on generative AI.** On 2026-11-21 an educator review found only Grid and Cboard advertising generative AI, aimed at board-building or fixing typed text, and not at speaking for the user. TD Snap states "it's not generative AI". Proloquo2Go and TouchChat advertise none. https://blog.aieducator.tools/posts/ai-tools-for-aac-users
2. **Cognixion is retiring Speakprose.** New sales end 2026-07-31 and connected services end 2027-03-30. They cite a pivot to FDA authorization work for Cognixion ONE (Breakthrough Device designation, not clearance). This is the most important cautionary signal: a funded company with an AI AAC app chose to retire it. The reason beyond their stated pivot is **unknown**. https://www.cognixion.com/speakprose
3. **The incumbent is big and says the market is under-served.** Dynavox Group 2025 net sales were SEK 2,467M (up 25%), and its CEO called it a "severely underpenetrated market". https://dynavoxgroup.com/blogs/press-releases/dynavox-group-year-end-report-2025
4. **AAC Board AI** shows the Chrome on-device approach has already won a prize, but its page does not mention listening to a conversation partner. https://developer.chrome.com/blog/ai-challenge-winners-2025

### 2.3 The gap, precisely

No shipping product found combines all of these:
1. Live transcription of the conversation partner.
2. On-device LLM that proposes about 4 short replies in the user's own style.
3. Core loop works offline.
4. A cloud side where an SLP or caregiver authors the profile and topic packs.
5. A web delivery model that needs no dedicated hardware.

Closest matches: SpeakFaster (research only), Valencia et al. prototypes (research), and Speakprose (retiring, features unverified). My search was not exhaustive, and small apps such as Ma-Talk AI and Spoken were not evaluated.

### 2.4 Technical caveat that cuts against the "offline core loop" pitch

Chrome built-in AI (Gemini Nano) requirements: https://developer.chrome.com/docs/ai/get-started
- Desktop Windows 10/11, macOS 13+, Linux, or Chromebook Plus only. **Android, iOS, and non-Plus ChromeOS are not supported** for the foundation-model APIs.
- At least 22 GB free storage; GPU with strictly more than 4 GB VRAM, or 16 GB RAM and 4+ cores.
- The Prompt API with audio input requires a GPU.
- An unmetered connection is expected (for the model download).

Consequence: the offline loop works only on capable desktop Chrome machines. That excludes phones, most tablets and many bedside or eye-gaze devices. Whether the Tobii Dynavox Windows devices meet the GPU requirement is **unverified**. Firebase AI Logic hybrid inference (on-device when available, cloud fallback) is the right mitigation, but then "offline" and "private" are conditional. Also **assumption:** Chrome's Web Speech API often sends audio to a cloud service, so on-device partner transcription needs verification.

---

## 3. RISKS

### 3.1 Ethics: authorship and autonomy

- SLPs in a 2025 study raised concerns about AI-assisted AAC drifting toward facilitated communication, where the question is who authors the message. Choosing a generated phrase made some users feel the system made the choice for them. https://arxiv.org/html/2503.17479v1 (the evidence base is only 3 SLPs in a focus group plus 1 interview.)
- Valencia et al. (12 AAC users): they want suggestions in their own style, with edit and delete controls. They fear sounding robotic, everyone talking alike, and observers assuming the machine did the work. https://discovery.ucl.ac.uk/10185220/1/3544548.3581560.pdf
- The educator review lists risks from the same CHI study: suggestions often lacked personal tone and sometimes invented details. https://blog.aieducator.tools/posts/ai-tools-for-aac-users
- Design implication: always show suggestions as options, let the user edit before speaking, never auto-speak, show provenance (typed, edited, or suggested) in a log, and let the user or SLP tune the "creativity" level.

### 3.2 Latency and accuracy

- Target latency for suggestions is about conversational turn-taking. I found no benchmark for Gemini Nano latency on this task, so latency and suggestion quality are **unverified**. The codingcat.dev post claims zero-latency client inference, which is marketing and not measured: https://codingcat.dev/post/chrome-built-in-ai-gemini-nano-prompt-api-guide
- SpeakFaster's gains came from abbreviation expansion with partner context, not from free-form reply suggestion. The 57% figure is an **offline simulation**. https://pubmed.ncbi.nlm.nih.gov/39487163/
- ASR errors on noisy hospital or restaurant speech are **assumption**, but they feed directly into bad suggestions. Always show the transcript so the user can see what the model heard.

### 3.3 SLP attitudes

- A 2025 survey found generally positive attitudes, especially among SLPs more familiar with AI. Barriers were uncertainty about user autonomy, lack of training, and fear of replacement. Sample size not given in the abstract. https://scholarworks.calstate.edu/concern/theses/nz8068488
- SLPs and educators say the team (not the AI) decides, and that AI should not be on by default: https://blog.aieducator.tools/posts/ai-tools-for-aac-users
- Implication: build for SLP control (a clinician switch for suggestion features, topic packs authored by the SLP) and frame the product as a rate enhancer under user authorship.

### 3.4 Regulatory and funding

- **Medicare SGD (NCD 50.1, LCD L33739):** covers SGDs for severe speech impairment only if seven criteria are met. These include a formal written SLP evaluation, a treatment plan, and that the SLP is not an employee of or financially tied to the supplier. https://www.cms.gov/training-education/medicare-learning-networkr-mln/compliance/medicare-provider-compliance-tips/speech-generating-devices
- General computing devices (tablets, laptops, phones) are not DME. A tablet-based SGD must have been designed by the manufacturer to function only as an SGD when first issued. But Medicare does reimburse **speech generating software only (HCPCS E2511) when installed on a general computing device**. Whether a browser-based web app can ever bill E2511 is **unverified** and needs a reimbursement specialist. Same CMS page.
- A private payer and Medicaid pattern: they tend to fund dedicated devices, not consumer apps. https://littlewords.ai/blog/aac-device-price
- **FDA:** a powered communication system is regulated under 21 CFR 890.3710, Class 2 (the example is the Noddle 510(k) K162817). https://fda.innolitics.com/device/K162817. Whether a software-only AAC web app with no hardware must seek clearance, or can market as general-purpose communication software, is **unverified; get regulatory counsel**. Cognixion is pursuing FDA authorization for its BCI product (Breakthrough designation): https://www.cognixion.com/speakprose
- A lightly regulated route (assumption): position v1 as a general text-to-speech and communication tool, not as a medical device claim, and avoid diagnostic or treatment claims.

### 3.5 Privacy of intimate conversations

- AAC users in the CHI study worried about data use without consent, breaches, humans reading medical context, and cloud processing. They asked for local processing and a way to stop the system listening constantly. https://discovery.ucl.ac.uk/10185220/1/3544548.3581560.pdf
- On-device inference is a genuine differentiator here. But the cloud profile and Firestore sync reintroduce the risk, so encrypt at rest and sync only the profile and vocabulary, not conversation transcripts, by default.
- Competitor privacy claims set the bar: AssistiveWare says it collects no conversation data for analytics, and Tobii Dynavox says it never trains shared models on customer data. https://blog.aieducator.tools/posts/ai-tools-for-aac-users
- **Assumptions to verify:** HIPAA applicability to an SLP-facing profile service; whether a Google Cloud/Firebase BAA covers the services you use; recording-consent laws in two-party-consent US states when a partner's speech is transcribed.

### 3.6 Business-model risk

- The Speakprose retirement is a warning that AI-AAC subscription businesses are hard (reason unconfirmed).
- Platform risk: Gemini Nano is desktop-only for now (section 2.4).
- Dedicated-device funding rules block insurance payment for tablet apps.

---

## 4. BUSINESS

### 4.1 Who pays

| Payer | Evidence | Fit |
|---|---|---|
| Individual or family (out of pocket) | App prices run $75 to $300 one-time or about $80 to $120 per year; see table 2.1 | Realistic first payer. ALS families often pay for apps while waiting for device funding (**assumption**). |
| ALS Association and non-profits | They run programs and publish guidance on Medicare SGD: http://web.alsa.org/site/PageNavigator/BP_8a_medicare_sgd.html. Whether they fund software subscriptions is **unverified**. | Channel and possible grant payer |
| SLP clinics and ALS clinics | SLPs write the evaluations that Medicare requires. Whether they would pay for a clinician dashboard is **unverified**. | Channel more than payer for now |
| Hospitals (ICU) | Institutional sale; large communication need (53.9% of ventilated patients could benefit): https://news.osu.edu/more-than-half-of-icu-patients-on-ventilators-have-the-ability-to-communicate/ | Slower, later |
| Insurers | Pay for dedicated SGDs (about $6,000 to $9,000); the narrow software route is HCPCS E2511 on a general device | Not a v1 payer; explore E2511 only with an expert |
| Schools | IEP teams choose; TD Snap offers free professional licenses and Grid for Schools was listed at $999 for three years | Out of scope for the beachhead |

### 4.2 Price anchors

- One-time apps: $149.99 to $299.99 (Proloquo2Go, TouchChat; sources conflict, see table).
- Subscriptions: TD Snap speech output $9.99 per month; Cboard Pro $8 per month or $79 per year; Grid £9.99 per month; Avaz £7.99 per month or £90.99 per year.
- Dedicated devices: about $6,000 to $9,000.
- Suggested v1 price (assumption, test it): free core with a paid profile/sync tier at about $8 to $15 per month for the family, plus a clinician pack. Ongoing LLM cost is low if the core loop is on-device and only profile building uses cloud Gemini.

### 4.3 Distribution channels

1. ALS clinics and multidisciplinary centers, and ALS Association and Target ALS content (https://targetals.org/news/how-als-affects-speech/ is an example of an education channel).
2. SLPs: the gatekeepers for Medicare and for device choice. Build SLP tools first (topic packs, profile builder).
3. Open-source and web: Cboard-style free distribution and word of mouth in AAC communities (**assumption**).
4. Hospitals for ICU: later, via speech pathology and nursing.
5. Chrome Web Store and PWA install, plus the hackathon exposure.

### 4.4 Rough reachable market (arithmetic is mine; inputs are sourced)

US ALS only:
- About 33,000 people living with ALS (https://www.facebook.com/NOLAnews/posts/first-findings-for-state-level-als-data-released-how-does-louisiana-compare-http/1444734241015982/, weak source) times 80% who lose speech (https://pmc.ncbi.nlm.nih.gov/articles/PMC3096454/) gives **about 26,000 people**.
- At about $120 per year per user, that is **about $3M per year in the US if everyone paid**. At a realistic 5 to 10% penetration, that is **about $150K to $300K per year**. That is a lifestyle business, not a venture one.

Wider ceilings (inputs sourced, conversion assumed):
- US AAC users: more than 2 million (https://www.nidcd.nih.gov/directory/united-states-society-augmentative-and-alternative-communication-ussaac). Only a fraction are text-literate adults with intact cognition. That fraction is **unverified**.
- Aphasia: about 2M US, and 180K new per year (https://www.nidcd.nih.gov/health/aphasia).
- Laryngeal cancer: 12,290 new US cases per year (https://seer.cancer.gov/statfacts/html/laryn.html).
- Global SGD hardware market: Mordor Intelligence estimates USD 430M in 2027 growing to USD 747M in 2032 (low-reliability analyst summary): https://www.mordorintelligence.com/industry-reports/speech-generating-devices-market. Dynavox Group alone had 2025 net sales of SEK 2,467M. https://dynavoxgroup.com/blogs/press-releases/dynavox-group-year-end-report-2025

Take-away: the AAC market is real (hundreds of millions of dollars) but is dominated by hardware and clinical services. A web-app entrant should expect a niche subscription business plus a possible B2B route through clinics, unless it can unlock insurance reimbursement.

---

## 5. Recommendations

1. **Hackathon framing:** "An AAC reply accelerator for people with ALS." Anchor on the 8 to 10 wpm versus 150 to 200 wpm gap and on SpeakFaster as scientific validation (not as competition).
2. **Demo must show authorship control:** suggestions are drafts, one tap or edit, never auto-spoken, with a visible "you chose this" log. This turns the ethics risk into a selling point.
3. **Name the platform limit honestly:** on-device works on desktop Chrome with a capable GPU; use Firebase AI Logic hybrid to fall back to cloud elsewhere.
4. **Validate before building more:** interview 5 to 10 ALS caregivers and 3 to 5 SLPs at an ALS clinic. Specific questions: do they already use a laptop or Windows eye-gaze device; would they trust partner-speech transcription; who pays today.
5. **Ask why Cognixion retired Speakprose** (reach them via their transition page or the community) before committing to a subscription model.
6. **Get regulatory counsel** on FDA classification and Medicare E2511 before any launch claims.

## 6. Gaps in this research

- No Reddit content (blocked). No direct ALS-forum quotes beyond the UK evidence-base snippet.
- Prices for Proloquo4Text, Predictable, LAMP, Voiceitt, Speech Assistant AAC were not retrieved.
- Offline behaviour for most competitors is unverified.
- ALS case counts rely partly on a social-media relay of CDC data; the CDC 2014 figure is the sturdier source.
- Gemini Nano latency and quality on short-reply generation is not benchmarked here; test it.
- Apple Live Speech details and Project Relate current status were not confirmed from primary pages.
