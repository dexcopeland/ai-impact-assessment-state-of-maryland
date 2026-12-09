# How to Use This Tool

Use this tool to draft an Algorithmic Impact Assessment (AIA) for an artificial intelligence (AI) system at a Maryland state agency.

You answer a form in your browser. The page writes the draft from your answers with fixed rules. Nothing is sent to a server.

Open the tool: [https://dexcopeland.github.io/ai-impact-assessment-state-of-maryland/](https://dexcopeland.github.io/ai-impact-assessment-state-of-maryland/)

Every screen shows this line: **Agency draft — not approval. Send DoIT the signed Executive Summary.** DoIT is the Maryland Department of Information Technology.

The package is an agency draft. It does not approve the system. It does not authorize your agency to buy, use, or deploy the system. The website does not send the package to DoIT. You send the signed Executive Summary.

## Contents

- [What this tool is for](#what-this-tool-is-for)
- [Who should use it, and when](#who-should-use-it-and-when)
- [What to have ready](#what-to-have-ready)
- [Open the tool](#open-the-tool)
- [Complete the assessment](#complete-the-assessment)
- [High-risk assessments](#high-risk-assessments)
- [Prohibited uses](#prohibited-uses)
- [Vendor certifications](#vendor-certifications)
- [What you receive, and what to do with it](#what-you-receive-and-what-to-do-with-it)
- [After you download](#after-you-download)
- [Where your answers live](#where-your-answers-live)

## What this tool is for

The tool is the in-browser form an agency uses to prepare an AIA. You describe the AI system, the people it affects, and the safeguards you have. The page then drafts four documents.

The draft follows the shape of Maryland's published AI rules. Those include the State Finance and Procurement Article (SF&P) §§ 3.5-801, 3.5-803, 3.5-804, and 3.5-805, and DoIT's [Responsible AI Policy](https://doit.maryland.gov/policies/ai/Pages/maryland-responsible-ai-policy.aspx) (Version 1.0, issued 23 May 2025) and its [implementation guidance](https://doit.maryland.gov/policies/ai/Pages/maryland-responsible-ai-policy-implementation-guidance.aspx).

Some question wording and scoring rules are still proposals. The tool uses them so you can finish a draft. The report says when a finding is recommended practice rather than a State rule. The proposed list is in [`content/RULES.md`](../content/RULES.md).

## Who should use it, and when

Use it if you are Maryland state agency staff preparing an AIA for an AI system your agency may buy, build, or use.

Use it when the system is still in planning or procurement. Also use it when the system is already in a pilot or in live use. This tool is for use cases the department has already classified as high-risk. Pilot and Live ask whether an impact assessment was done before deployment.

You do not have to be the Agency Lead to fill in the form. The Agency Lead still signs the Executive Summary. The form asks for that person's name, role, and email either way. The report prints all three in the acknowledgment.

## What to have ready

Gather what you know about the system before you start. You can leave a fact blank and come back. A blank required answer is treated as a gap.

Have these ready:

- Your agency, unit, and role. Write a role, such as program manager. Do not write a person's name in a role field.
- Whether you are the Agency Lead, and the Agency Lead's name, role, and email. The report prints all three with the signature.
- The name of the AI system.
- Who built it. If a vendor is involved, have the vendor, product, and version.
- What the system does, and the process it changes.
- Whether any prohibited use applies. The list is [below](#prohibited-uses).
- Which areas of life the output can affect, and whether it acts on individual people.
- Whether the output decides, recommends or scores, or only gives information to staff.
- The ServiceNow request number (RITM) for the high-risk classification. It looks like RITM0012345.
- The AI type. For example, a large language model or a statistical model.
- The kinds of data it uses, and the data level.
- For a vendor product, the certification names, a statement that the product is within that scope, and whether the results can be given to DoIT on request. Do not bring the certificate file.
- The deployment status: Planning, Procuring, Pilot, or Live.

The questions ask about the AI system. Do not paste a resident's case file, a person's case notes, or other resident data into an answer.

The first section asks for the ServiceNow request number (RITM). It also asks who built the system, the AI type, and the data level. This form does not open ServiceNow. A number that does not look like RITM0012345 is still saved. The report prints it and says it is not a ServiceNow request number.

## Open the tool

Go to [https://dexcopeland.github.io/ai-impact-assessment-state-of-maryland/](https://dexcopeland.github.io/ai-impact-assessment-state-of-maryland/).

Your agency can also run its own copy on an internal site or a single computer. That takes some technical setup; see [CONTRIBUTING.md](../CONTRIBUTING.md).

The first page explains what the tool is for. It has three buttons:

- **Start an assessment** opens the start screen.
- **Read the guide** opens this guide in the tool. The **Guide** link at the top of every page opens it too. Your answers stay where you left them.
- **Download guide (PDF)** saves this guide as a PDF. The guide page has the same button.

![Start screen of the Algorithmic Impact Assessment. The left rail lists sections. The main area offers Start a new assessment, Load an example, and Load a saved file. Save draft and Download report package sit at the bottom of the rail.](images/start-assessment.png)

The start screen gives you four ways in:

1. **Start a new assessment.** This clears the copy stored in this browser.
2. **Continue saved draft.** This appears when this browser already has answers. It restores that copy.
3. **Load an example.** These are fictional drafts, so you can see how a finished form looks. The list groups them by who built the system: the State or a vendor. Each description ends with the readiness status that example's draft gets. The screen says the agency and system are fictional. Do not file an example as your agency's assessment.
4. **Load a saved file.** Choose an answers file you saved earlier. The file is JSON (a text file of your answers).

## Complete the assessment

### Work section by section

A rail on the left lists the sections. **Save draft** and **Download report package (.zip)** sit at the bottom of that rail.

The rail lists these sections. It numbers only the sections that apply to your answers:

1. High-risk intake
2. About this request
3. The AI system
4. Decisions and oversight
5. Data
6. Vendor terms
7. Vendor certifications
8. Status
9. Risks and safeguards
10. Attestation

Vendor terms stay on the list until you say the State built the system with no vendor and no outside model. Vendor certifications stay off the list unless the system is a vendor product. A certification with an in-scope statement and the DoIT attestation can hide questions its controls cover. See [Vendor certifications](#vendor-certifications). The data level hides encryption at Level 1, and it shows the privacy review at Level 3, Level 4, or Unknown.

Each question sits on its own card. Short fields in the same question can sit side by side on a wide screen. Labels, helper text, and inputs line up across the two columns, including when only one field has helper text. On a narrow screen those fields stack in one column.

![The assessment form, with the section list in the left rail. Save draft and the zip download are at the bottom of the rail.](images/section-and-rail.png)

The first section is High-risk intake. It asks for the ServiceNow request number (RITM), who built the system, the AI type, and the data level.

The screenshot uses the fictional example "Website help chatbot on Amazon Bedrock." Your assessment will show your own answers.

Many safeguard questions are a set of statements. The lines run from a weaker practice to a stronger one, and the last line is "We don't know / not determined yet." Some lines ask for a target date. The strongest line can ask for one short line of evidence.

The re-check question is one required checkbox. You acknowledge that you must complete a reassessment when the model version, data, tools or permissions, or use changes. If none of those changes happen, you must still complete one at least once a year, within 12 months of the last assessment. That section stays incomplete until you check it.

Choose **Save and continue** to move ahead. The browser saves when you continue. If a required answer is still blank, the page lists it. You can continue. A blank answer counts as a gap. On the last section, the button says **Review and create draft**.

You can open a section you have already reached, and any section that has no blank required answers. Other sections stay closed until you reach them. After the draft report is open, you can open any section in the rail. **Back** returns to the previous section.

### Save your work

The browser keeps a working copy as you answer. The page says **Saved in this browser.**

**Save draft** downloads an answers file to your computer. The name looks like `AIA-answers-Unemployment-Help-Chatbot-fictional-.json`. Keep that file with your agency records. You need it to resume on another computer.

The file records three version numbers: `schema_version`, `form_version`, and `rules_version`.

If you choose **Home** after you change an answer, the page asks whether to download the file first. The working copy in this browser stays either way. **Stay** returns you to the form.

If this browser cannot store the draft, the page says: "This browser did not keep that draft. Use Save JSON file to keep it." Choose **Save draft** and keep the downloaded file.

**Start a new assessment** clears the working copy in this browser. Download a file first if you still need those answers.

### Resume from a saved file

On this same browser and computer, choose **Continue saved draft**.

On another computer, or after you clear this browser's site data, use **Load a saved file** and pick the JSON file. You can load a file from the start screen or from inside the form.

The page accepts an answers file from this tool when the schema major version matches. It then scores the file with the current rules. If the file is not an answers file, the page says so and leaves your current draft in place.

Continuing a draft or loading a file returns you to the form. Choose **Review and create draft** on the last section to open the draft report again.

### Open the draft report

**Review and create draft** opens the draft report. You can also choose **Draft report** in the rail after that.

Read the draft on screen before you download. If required answers are still blank, a notice counts them. Blank answers are treated as gaps, or as not yet in place.

In the Executive Summary, complete the sign-off before you download:

- Check the Agency Lead's name, role, and email. They come from the form and are printed in the acknowledgment. You can correct them here.
- Pick the date next to that name.
- Leave the signature blank. Sign by hand on the printed copy, or in the signature field of the PDF (Portable Document Format).

Those entries are saved in the answers file. The signature is never stored.

The on-screen draft shows all four documents on one page. **Draft checks** is a mechanical check of that draft. A pass there is not an approval.

### Download the zip

Choose **Download report package (.zip)** at the bottom of the rail.

Confirm the attestation first. Until you do, the zip stays off. The page says: "The report package stays off until the attestation is confirmed." You can still read the on-screen draft. The tool labels that block as a proposed rule.

The zip is built in your browser. It holds four PDFs and the same four documents as Word files. It also holds a short What to Do Next PDF. The names come from the system name. A file looks like `Unemployment-Help-Chatbot-fictional-1-Executive-Summary.pdf`. The zip looks like `Unemployment-Help-Chatbot-fictional-report-package.zip`.

Each PDF is US Letter. The header names the system and the document. The footer shows the report date and the page number, in the form "Page 1 of 4."

If a character is missing from the report fonts, the page names that character and the question after the download.

Downloading does not send anything to DoIT.

## High-risk assessments

This tool is only for use cases the department has already classified as high-risk. There is no shorter general assessment. The first section records the ServiceNow request number and the three facts that open or hide later sections. Vendor certifications appear only for a vendor product.

The draft gives the system one of three readiness statuses:

| Status                | What it means                                                                                                         |
| --------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Ready                 | The safeguards the tool checks are in place. This is still not an authorization to deploy.                            |
| Ready with conditions | No checked safeguard is missing, but some are only partly in place, or another item is open, such as the attestation. |
| Not ready             | At least one checked safeguard is not in place, or the agency selected a prohibited use.                              |

The status line also names up to three of the most important gaps by check name, such as "bias testing (C6)." See [Prohibited uses](#prohibited-uses) for the red flag.

## Prohibited uses

The prohibited-use question lists the five Prohibited Uses from the Responsible AI Policy, Version 1.0, issued 23 May 2025, plus **None of these** and **Unknown**. The form shows the policy's sentences. The five uses are:

1. Real-time and covert biometric identification of a person, including facial recognition and iris scanning, without that person's knowledge or meaningful consent.
2. Emotion analysis that classifies facial expressions, body movements, or language into emotions or sentiments.
3. Fully automated decisions, including agentic AI, that fall under the Unacceptable Risk uses on that policy page. In the policy sentence, "outlined above" means that Unacceptable Risk tier.
4. Social scoring that tracks and classifies people based on behavior, socioeconomic status, or personal characteristics.
5. Cognitive behavioral manipulation of people or specific vulnerable groups.

If you select a listed use, the draft shows a red flag at the top of the Executive Summary. The red flag names the use and says the agency must stop that use and consult DoIT. The status is Not ready. The same questions stay open. The form does not approve or reject the system. Unknown is not a confirmed prohibition.

The policy page is [Maryland's Responsible AI Policy](https://doit.maryland.gov/policies/ai/Pages/maryland-responsible-ai-policy.aspx).

## Vendor certifications

Certification questions appear only when the answer for who built the system is a vendor product, including a vendor product the agency changed. A system built by the State, with or without an outside model, does not show them and gets no credit.

The form asks you to name the certifications, write that this product is within their scope, and check that the results are available and will be provided to DoIT on request. It does not ask you to upload or paste the certificate or the report.

These certifications can credit the MD-AIRF controls they cover and hide the matching questions:

- SOC 2 (System and Organization Controls 2)
- FedRAMP (Federal Risk and Authorization Management Program)
- StateRAMP (State Risk and Authorization Management Program)
- ISO/IEC 27001 (an international information-security standard)
- ISO/IEC 42001 (an international AI management-system standard)
- AIUC-1

**None** and **Unknown** never count. Without the in-scope statement and the attestation, the covered questions stay on the form.

A credited line in Evidence is marked "Credited (…)." The report names the certification as evidence and says the agency holds the results and will provide them to DoIT on request. The certification does not mark the control fully met. It does not close the item by itself. The recommended mitigation stays the MD-AIRF statement.

A certification does not skip these questions:

- Prohibited use, affected areas, and the decision role
- Human review of outputs that have consequences
- Data level and special data rules
- Training on State data
- Limits on documents the system pulls into its answers
- Accuracy testing for this workflow
- Deployment approval
- The re-check acknowledgement

A certification alone does not satisfy the contract-term statements.

## What you receive, and what to do with it

The zip holds four documents. You get each one as a Word file and as a PDF. The on-screen draft shows the same four, one after another. The zip also holds a short What to Do Next PDF.

Each document starts with the banner: **Agency draft — not approval. Send DoIT the signed Executive Summary.** An example also says the agency and system are fictional.

![Top of the on-screen draft report for a fictional system. The Executive Summary repeats the agency-draft banner, then opens with the Summary: the readiness status, the main gaps, and what the agency does next.](images/draft-report.png)

### Executive Summary

This is the document the Agency Lead signs.

It includes:

- A Summary paragraph. It gives the readiness status, names the main gaps, and says what the agency does next: assign the next steps, have the Agency Lead sign, and send DoIT a copy of the signed Executive Summary. If a prohibited use is selected, a red flag appears above the paragraph.
- A purpose section, "About this summary." It says the summary is for the agency, that it is not an approval, and that you keep the full package in agency records. It also says DoIT did not check that your answers are accurate.
- The system name, agency, capabilities, purpose, deployment, and decision role. It includes the ServiceNow request number (RITM). If you leave that number blank, the summary says no request number is recorded.
- A deadline line tied to SF&P § 3.5-803(e). When the date depends on the procurement date, the line says DoIT AI Governance will confirm it. A system built by the State, with no vendor and no outside model, does not get a date from that subsection.
- What is in place, where there is room for improvement, and one table of risks and recommended practices. The rows are in priority order. Each risk names the Evidence section it comes from. The recommended practice is the MD-AIRF control statement. The last column lists the MD-AIRF control IDs.
- Next steps. Each step is one sentence and names the Evidence section it comes from. If nothing is open, the draft says no follow-up step is open.
- The Agency Lead acknowledgment. That block prints the signer's name, role, and email, then the signature line.
- An inventory table under SF&P § 3.5-803(b).

![The Summary at the top of the Executive Summary for a fictional example. It gives the readiness status, the main gaps, and what the agency does next.](images/summary.png)

The inventory table has these rows: name of the system, vendor, capabilities, purpose and intended uses, impact assessment before deployment, decision role, and a summary that repeats the readiness status and main gaps. The capabilities row can also include the longer system description when you answered that question.

![The inventory table under SF&P section 3.5-803(b), with Field and Value columns. The Evidence document begins under the table.](images/inventory.png)

The statute text is [SF&P § 3.5-803](https://mgaleg.maryland.gov/mgawebsite/Laws/StatuteText?article=gsf&section=3.5-803&enactments=false).

**What to do with it.** The Agency Lead signs the acknowledgment. Sign the printed copy by hand, or sign the PDF signature field. Keep a copy with the rest of the package. Send DoIT a copy of the signed Executive Summary. This website does not send it.

### Evidence

Evidence is the reference for the Executive Summary. For each gate and criteria check, it records what was checked, the result, and the answers that drove it. It also records prohibited use, data level, and the recommended-practice checks.

Recommended-practice checks cite controls from the Maryland AI Risk Framework (MD-AIRF), draft 0.3.1. That catalog is not adopted State policy. Those findings are recommendations. The draft line at the top of each document names the catalog version and commit.

When an attested certification covers a line, Evidence marks it credited and says the agency holds the results for DoIT. See [Vendor certifications](#vendor-certifications).

**What to do with it.** Keep it in the agency's records with the rest of the package. Use it when someone asks what an Executive Summary line was based on.

### Assessment Submission Record

This document lists every question and the answer you gave, in order. It names the system and the date saved on the answers file. Answers are copied as you entered them.

The date is the save date. It does not mean the file was sent to DoIT.

**What to do with it.** Keep it in the agency's records. It is the copy of what you answered.

### Follow-Up Actions

This document lists the follow-up steps, one sentence each. It shows the owner and the due date when the assessment has them. Each step names the Evidence section it comes from. If nothing is open, it says no follow-up step is open.

**What to do with it.** Keep it in the agency's records. Use it to assign the open work. The owner and due date, when this assessment records them, are on each follow-up step.

### What to Do Next

This short PDF lists the files in the zip and what to do with each one. It also lists the steps after you download and when to reassess. Its words come from this guide.

**What to do with it.** Read it first. Keep it with the rest of the package.

## After you download

The zip is a draft for your agency's records. Work through this list once you have it:

1. Read the draft. Blank required answers count as gaps, or as not yet in place.
2. Complete the sign-off in the Executive Summary. Check the Agency Lead's name, role, email, and date.
3. Leave the signature blank in the file. Sign the printed copy by hand, or sign the signature field of the PDF. The signature is never stored.
4. Keep the whole package — all four documents — in your agency's records. Keep the answers file too if you may need to resume later.
5. Send DoIT a copy of the signed Executive Summary. The website does not send it, and downloading does not send anything to DoIT.
6. Use the Follow-Up Actions document to assign the open work. The owner and due date, when this assessment records them, are on each follow-up step.
7. Use Evidence when someone asks what an Executive Summary line was based on.

### When to reassess

The re-check question in the form asks you to acknowledge this rule. Complete a new assessment when any of these change:

- The model version
- The data
- The tools or permissions
- The use

If none of those change, complete one at least once a year, within 12 months of the last assessment.

## Where your answers live

Your answers stay in this browser on this computer. The page stores a working copy in the browser's local storage. Nothing is sent to a server. The header says so.

**Save draft** and **Download report package (.zip)** write files on your computer. You choose where to keep them. The Word files and PDFs are built in the browser.

The working copy is tied to this browser on this computer. Another browser, another computer, or clearing this site's data removes it. Keep the JSON file if you need to resume.

The Agency Lead's name, role, and email are in the JSON file and in the report. The acknowledgment in the Executive Summary prints all three. The Submission Record copies them with the other answers.

The Agency Lead's date is in the JSON file and in the Executive Summary. The signature is not stored.

Do not put resident data in the file. Role fields ask for a role, not a person's name. The form warns you when a role field looks like a person's name. The Agency Lead name is the exception. The report prints that name with the role and email.

---

This guide covers the tool as shipped. If a question, rule, or report paragraph needs to change, see [CONTRIBUTING.md](../CONTRIBUTING.md).
