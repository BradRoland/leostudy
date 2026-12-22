# Local practice and enrollment review

## Exam coverage

The app follows the Class 180 success criteria in `src/content/studyGuideExamBlueprint.ts`. California POST describes [TMAS](https://post.ca.gov/TMAS) as its testing platform. The [Regular Basic Course chart](https://post.ca.gov/portals/0/post_docs/basic_course_resources/TMAS/RBC.docx) shows cumulative coverage and distinguishes recommended foundation instruction from tested domains. The document is dated July 2018. Use the academy’s current instructions to resolve any differences.

| Practice bank | LDs included | Cases | Questions |
| --- | --- | ---: | ---: |
| TMAS 1 | 5, 15, 16, 20, 39 | 32 | 138 |
| TMAS 2 | TMAS 1 plus 6, 7, 8, 9, 10 | 50 | 250 |
| TMAS 3 | TMAS 2 plus 11, 12, 25, 26, 28, 37, 40, 43 | 50 | 250 |
| Focused review | 15, 16, 20 | 50 | 250 |

These are practice counts. TMAS 1 draws from the relevant TMAS 2 material and adds five original cases. The Scenarios tab has two additional standalone banks and reuses the TMAS 3 practice bank. In the standalone TMAS 2 bank, related prompts share a case explanation. The practice exams include one changed-fact or inference question per applicable case in place of automatically generated true/false restatements.

In Exam mode, scoring, rationale and objective labels appear at the end. Study mode keeps the immediate feedback. The sampler draws across learning domains, groups items by case and shuffles answer positions except for true/false. A short set may cover only part of the full list. No official question weights, pass marks or live exam items are implied. An academy instructor should verify case law, local policy and TTS references before release.

### Review references

- [POST training and testing specifications](https://post.ca.gov/training-and-testing-specifications-for-peace-officer-basic-courses) and [student workbooks](https://post.ca.gov/Download-Student-Workbooks)
- POST [LD 15](https://post.ca.gov/portals/0/post_docs/basic_course_resources/workbooks/LD_15-V5.2.pdf), [LD 16](https://post.ca.gov/portals/0/post_docs/basic_course_resources/workbooks/LD_16-V5.1.pdf) and [LD 20](https://post.ca.gov/portals/0/post_docs/basic_course_resources/workbooks/LD_20-V6.0.pdf)
- [CALCRIM 1800 on larceny](https://www.justia.com/criminal/docs/calcrim/1800/1800/) and [CALCRIM 1700 on burglary](https://www.justia.com/criminal/docs/calcrim/1700/1700/)
- [SB 357](https://legiscan.com/CA/text/SB357/2021), [false identification](https://law.justia.com/codes/california/code-pen/part-1/title-7/chapter-7/section-148-9/), [mandated reporting](https://codes.findlaw.com/ca/penal-code/pen-sect-11166/) and [reporter confidentiality](https://codes.findlaw.com/ca/penal-code/pen-sect-11167/)

## Scope of the local previews

The practice simulator on port 5189 runs on the host computer. A temporary in-browser Auth client verifies the user’s email and password, reads their profile name and requests local-scope sign-out. Auth may record a sign-in. The simulator accepts a display name as a cosmetic label and provides no authority over live accounts. Messages, matches and the dummy partner are in memory. Signing out, restarting the service, starting a new practice login or reaching the two-hour limit ends the practice session. Keep this service bound to loopback. The simulator is suitable for workflow testing and does not validate production latency, remote worker behavior or live delivery.

The sample signup simulator on port 5186 closes Class 181 enrollment and preserves existing demo memberships. It adds Fresno State Police Academy Class 183 when first requested on or after January 4, 2027 at midnight Pacific. The local catalog includes the prior agency names available in the checkout. The separate [rollout draft](class-183-rollout.sql) is outside migrations. It would merge previous departments and global agency settings on an approved rollout. No database operation is scheduled. Review live-only department names and test the draft in a disposable environment before any rollout.
