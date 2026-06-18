# The IT Job Filter — How We Block Non-IT Jobs

## 🧠 The Problem

Job boards like Rekrute publish jobs from **all** industries in their IT category — not just software. A search for "IT jobs" can return:

- "Ingénieur Commercial" (a sales engineer — the word "ingénieur" appears, but the job is sales)
- "Journalist Digital Web" (a web content writer — the word "web" appears, but it's not a dev role)
- "Ingénieur Matériaux et Procédés" (a materials engineer — nothing to do with software)
- "Technico-commercial" (a sales rep with some technical knowledge)

These are not software engineering jobs. DevBoard should only show jobs that require actual programming, DevOps, data, or systems skills.

The solution is a **keyword filter** applied to every job before it enters the database.

---

## 📄 Where the Filter Lives

**File:** `artifacts/api-server/src/lib/sources/it-filter.util.ts`

Every source (Rekrute, Remotive, LinkedIn, Indeed) calls this filter before returning results. No job reaches the database without passing through it.

```typescript
import { isITJob } from "./it-filter.util";

// Inside each source's fetch() method:
const itJobs = allScraped.filter((j) => isITJob(j.title, j.description ?? ""));
```

---

## 🔢 The Three-Step Logic

The filter function `isITJob(title, description)` applies three steps **in order**:

### Step 1 — Hard Blocklist on the Title (Immediate Reject)

If the **job title** contains any term from the blocklist, the job is rejected immediately — no matter what the description says.

```
Title: "Ingénieur Commercial en Informatique"
                ↑
         "commercial" is in the blocklist
               → REJECTED
```

The blocklist covers:
- **Sales:** `commercial`, `vente`, `vendeur`, `account manager`, `technico-commercial`
- **Marketing:** `marketing`, `community manager`, `social media`, `copywriter`
- **Finance:** `comptable`, `contrôleur de gestion`, `auditeur`, `expert-comptable`
- **Writing:** `journaliste`, `journalist`, `rédacteur`, `writer`, `reporter`
- **HR:** `ressources humaines`, `recrutement`, `talent acquisition`
- **Legal:** `juriste`, `juridique`, `avocat`
- **Logistics:** `logistique`, `supply chain`, `transport`, `livreur`
- **Non-software engineering:** `génie civil`, `matériaux`, `métallurgie`, `mécanique`
- **Medical:** `médical`, `pharmacie`, `infirmier`, `médecin`
- **Administrative:** `secrétaire`, `réceptionniste`, `assistante`
- **Other:** `cuisinier`, `gardien`, `agent de sécurité`

**Why blocklist the title and not the description?** An "Ingénieur Commercial" job description might say "vous maîtrisez les outils informatiques" (you know computer tools) — which would accidentally match IT keywords. The title is the clearest signal of what the job actually is.

---

### Step 2 — IT Keyword Match in the Title (Accept)

If the title wasn't blocked in step 1 and it contains at least one IT keyword, the job is accepted.

```
Title: "Développeur Full Stack React/Node.js"
              ↑                    ↑
       "développeur" is IT    "React" is IT
             → ACCEPTED
```

The IT keyword list covers:

**Programming languages:** `javascript`, `typescript`, `python`, `java`, `php`, `kotlin`, `swift`, `c#`, `.net`, `ruby`, `golang`, `rust`, `scala`, `bash`

**Frameworks:** `react`, `vue`, `angular`, `node.js`, `laravel`, `symfony`, `django`, `spring`, `flutter`, `express.js`, `next.js`, `nestjs`, `fastapi`

**Software roles (English):** `software developer`, `software engineer`, `developer`, `programmer`, `frontend developer`, `backend developer`, `full-stack developer`, `devops engineer`, `data engineer`, `data scientist`, `ml engineer`, `qa engineer`

**Software roles (French):** `développeur`, `developpeur`, `ingénieur logiciel`, `ingénieur développement`, `ingénieur devops`, `ingénieur data`, `ingénieur cloud`, `ingénieur réseaux`, `ingénieur sécurité`, `ingénieur informatique`, `architecte logiciel`, `architecte cloud`, `administrateur système`, `technicien informatique`

**Domains:** `web development`, `cloud computing`, `cybersecurity`, `machine learning`, `deep learning`, `artificial intelligence`, `data science`, `big data`, `blockchain`, `erp`, `sap`

**Infrastructure:** `aws`, `azure`, `gcp`, `docker`, `kubernetes`, `linux`, `postgresql`, `mongodb`, `redis`, `terraform`, `ci/cd`

---

### Step 3 — Weak Title, Strong Description (Fallback Accept)

Some legitimate IT jobs have neutral titles that contain no keywords — for example:
- `"Stage PFE"` (final-year internship — could be anything)
- `"Consultant"` (could be IT consulting or business consulting)
- `"Chef de Projet"` (could be IT project manager or construction project manager)

For these, we look at the **description**: if it contains **2 or more** IT keywords, the job is accepted.

```
Title: "Stage PFE"  → no keyword match in step 2, not blocked in step 1

Description: "Vous développerez une application React avec une API Node.js
              et une base de données PostgreSQL..."
                ↑         ↑         ↑         ↑            ↑
              React     Node.js     API    PostgreSQL   (develops = develops)

→ 4 IT keywords found in description → ACCEPTED
```

**Why require 2 and not 1?** Any job description might mention a computer in passing ("vous utiliserez un logiciel informatique"). A single keyword match would produce false positives. Two or more strongly suggests the role involves IT work.

---

## 🔄 Decision Flowchart

```
isITJob(title, description)
          │
          ▼
Does the title contain a BLOCKLIST term?
          │
     YES──┤──NO
          │    │
          ▼    ▼
       REJECT  Does the title contain an IT_KEYWORD?
               │
          YES──┤──NO
               │    │
               ▼    ▼
            ACCEPT  Does the description contain 2+ IT_KEYWORDS?
                    │
               YES──┤──NO
                    │    │
                    ▼    ▼
                 ACCEPT REJECT
```

---

## 📊 Real Examples

| Job Title | Step 1 (Blocklist) | Step 2 (Title keyword) | Step 3 (Desc. keywords) | Result |
|---|---|---|---|---|
| Développeur Full Stack React | ✅ pass | ✅ "développeur" | — | ✅ Accept |
| Ingénieur Devops Cloud | ✅ pass | ✅ "devops" | — | ✅ Accept |
| Stage PFE Data Science | ✅ pass | ✅ "data science" | — | ✅ Accept |
| Stage PFE (description has Python, Django) | ✅ pass | ❌ no keyword | ✅ 2 keywords | ✅ Accept |
| Ingénieur Commercial | ❌ "commercial" | — | — | ❌ Reject |
| Journalist Digital Web | ❌ "journalist" | — | — | ❌ Reject |
| Ingénieur Matériaux | ❌ "matériaux" | — | — | ❌ Reject |
| Chef de Projet (construction desc.) | ✅ pass | ❌ no keyword | ❌ 0 keywords | ❌ Reject |
| Technico-Commercial Informatique | ❌ "technico-commercial" | — | — | ❌ Reject |

---

## ✏️ How to Maintain the Filter

The filter is designed to be easy to update as you encounter false positives or false negatives.

**A non-IT job is slipping through?**
1. Look at its title
2. Find the term that makes it clearly non-IT
3. Add that term to `IT_TITLE_BLOCKLIST` in `it-filter.util.ts`
4. Restart the server — the filter applies at ingestion time

**A legitimate IT job is being rejected?**
1. Look at its title
2. Find the IT term that should be in the keyword list
3. Add it to `IT_KEYWORDS` in `it-filter.util.ts`
4. Restart the server

**After updating the filter, you can wipe and re-ingest:**
```bash
# Clear all jobs and re-ingest with updated filter
psql $DATABASE_URL -c "TRUNCATE TABLE jobs;"
# Then restart the server — startup ingestion runs automatically
```

---

## ⚠️ Known Limitations

1. **Context-blind:** The filter checks if a word appears anywhere in the title — it doesn't understand context. "Ingénieur en Génie Civil" passes step 1 (no blocklist term), fails step 2 (no IT keyword), and is rejected at step 3 if the description is also non-IT. But "Ingénieur Civil et Informatique" would pass (contains "informatique").

2. **French-English only:** The blocklist and keywords cover French and English terms. Arabic job titles (common on Rekrute for Moroccan regional jobs) may not be filtered correctly.

3. **No semantic understanding:** The filter works on exact substring matches — it doesn't understand that "Chef de Projet SI" (Système d'Information = IT project manager) is an IT role while "Chef de Projet BTP" (construction project manager) is not. Both would pass step 2 if "chef de projet" is not in the blocklist. Adding contextual awareness would require an AI/NLP model.
