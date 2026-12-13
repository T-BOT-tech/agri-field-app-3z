# Agri Field mobile screen gallery audit

**Reference source:** `Gallery_20261211_201731_261211_201849.pdf` (16 pages, uploaded 11 Dec 2026)  
**Audited against:** `feature/work-operations-domain-assignee-picker-20261212`  
**Purpose:** Keep the uploaded gallery as the screen-level acceptance reference. A passing build or navigation smoke test alone does not establish visual acceptance.

## Page-by-page traceability

| PDF page | Gallery reference | Current implementation / acceptance notes |
|---:|---|---|
| 1 | Work — Team & Review / supervisor workspace | Work screen retains the four views. Supervisor workspace now presents the six responsibilities shown in the gallery: workload/coverage; create, allocate and reassign; overdue work/exceptions; review submissions/evidence; accept or return with a reason; correction/resubmission history. |
| 2 | Work — Submitted | Existing Submitted view and sample submitted assignment retained. Included in the expanded Android smoke flow. |
| 3 | Work — In Progress | Existing In Progress view and sample active assignment retained. Included in the expanded Android smoke flow. |
| 4 | Work — My Work | Existing My Work list retained. The demo notice now distinguishes sample preview data from signed-in live operations. |
| 5 | Farmer registration | Existing offline-ready registration form retained: preferred name required; family name, locality, phone, gender and QR reference optional; possible-duplicate review; save locally. |
| 6 | Farmers list / Saved locally confirmation | Existing searchable farmer list, sync indicators, QR scan, settings, New Farmer action and local-save confirmation retained. The current smoke flow checks list and registration navigation; farmer-save confirmation still needs a dedicated end-to-end assertion. |
| 7–9 | Farmer profile — Overview | Primary tabs aligned to the gallery's five: Overview, Farms, Plots, Activity and Production. Overview retains personal profile, agricultural footprint, recent activity and organization/project participation. Evidence count remains in the profile metrics; tapping it reveals evidence records/actions. |
| 10 | Farmer profile — Farms | Existing farmer-to-farm relationship list, empty state, Add farm and Manage farms actions retained. Relationship is operational/report-based and does not imply legal title. |
| 11 | Farmer profile — Plots | Existing mapped-plot list, empty state and Map a plot action retained. A plot boundary is not required to register a farmer. |
| 12 | Farm workspace — Overview | Primary tabs aligned to Overview, Plots, Crop cycles and Production. Add farm and Link existing are separate actions below the tabs, as in the gallery. |
| 13 | Farm workspace — Add farm / relationship form | Existing farm identity and farmer relationship form retained, including local reference, locality, administrative area, country code, approximate area/source, coordinates, notes, relationship type, effective dates, source and notes. Farm and relationship are saved atomically on-device. |
| 14 | Relationship date validation alert | Validation exists for real ISO dates and end-before-start. Unit tests cover date validation; Android alert-level acceptance remains to be exercised. |
| 15 | Saved on this device confirmation | Farm and farmer relationship save together in one local transaction and are queued for synchronization. The expanded Android smoke flow now checks this confirmation. |
| 16 | Farm workspace — plot link selection prompt | Existing plot-link selector retained. The Link selected plot action now remains tappable when a farm is selected but no plot is chosen, so the user receives the gallery's explicit “Select a plot” prompt rather than a silently disabled control. |

## Shared visual and interaction rules

- Preserve the gallery's restrained field-operations visual language: pale green/neutral canvas, forest-green primary actions, white rounded content panels, clear hierarchy and readable labels.
- Keep the established bottom navigation: Home, Work, Farmers, Map and Profile.
- Keep the four Work views and five Farmer profile primary tabs; secondary capabilities must not displace the gallery's primary navigation.
- Distinguish local save, pending sync, server receipt and server verification. A locally saved record must never be presented as server-confirmed.
- Farmer registration must not require a government ID, phone number, QR code, farmer account or plot boundary.
- Farmer/farm relationships are reported operational relationships, not legal-title verification.
- Preserve evidence capture, farm/plot linking, crop cycles and production records without conflating their separate data meanings.

## Validation status and remaining acceptance gates

1. **Code alignment:** The profile and farm workspace navigation have been updated to match the gallery's primary structure. Work's supervisor view now contains the six reference responsibilities.
2. **Automated screen coverage:** The Android Maestro flow has been expanded to cover Work states, Farmers, Farmer profile, Farm workspace, local farm save and the plot-selection prompt. Its result must be inspected on the latest branch commit before acceptance.
3. **Visual review:** Compare the uploaded PDF with the latest emulator screenshots. Do not mark visual acceptance from testID assertions alone.
4. **Remaining interaction coverage:** Add or complete Android-level checks for farmer local-save confirmation and relationship-date validation. Existing date-validation unit tests are not a substitute for checking the native alert.
5. **Backend boundary:** Farm, farmer-relationship, plot-link, crop-cycle and production records currently remain local-only until their matching Worker/D1 synchronization support is deployed and verified. The UI must keep that warning visible and accurate.
6. **Relationship workspace:** Organization/project participation remains explicitly unconnected; do not imply that a farmer profile grants another organization access.

**Acceptance rule:** The gallery is the visual baseline. A screen is accepted only after its layout, navigation, control behavior and local/offline state are checked against the relevant reference page and the Android screenshots have been reviewed.
