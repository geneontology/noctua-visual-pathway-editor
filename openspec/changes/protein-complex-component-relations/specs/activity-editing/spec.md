# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Protein complex rows offer only has part`
- TO: `### Requirement: Protein complex rows offer component relations`

## MODIFIED Requirements

### Requirement: Protein Complex form template
The Protein Complex create form SHALL show a visible, required "Molecular Function" row, a required protein complex enabler with no parts, and the "(MF) part of (BP)" and "(MF) occurs in (CC)" rows. Above the sections it SHALL show the note "Note that this should be used rarely, and only in the case where the activity cannot be ascribed to a single subunit of a complex".

#### Scenario: Complex starts with no parts
- **WHEN** the "Protein Complex Form" opens
- **THEN** the protein complex row has no component rows beneath it and the Molecular Function row is visible and editable

### Requirement: Single-valued relations are offered once
A relation that may appear only once on a row (molecular function `part of`, `occurs in` and `happens during`; biological process `part of`; the cellular, anatomical and chemical location relations) SHALL be removed from the row's insert menu once the row already has it. Multi-valued relations (`has input`, `has active component`, `has accessory component`, gene product `part of`) SHALL remain offered.

#### Scenario: has input stays available
- **WHEN** a molecular function row already has one "has input" row
- **THEN** "Add Context" still offers "has input" and no longer offers "happens during" once a happens-during row exists

#### Scenario: Component relations stay available
- **WHEN** a protein complex row already has a "has active component" row and a "has accessory component" row
- **THEN** its "+" still offers both "has active component" and "has accessory component"

### Requirement: No recursive complex insertion
A row reached through `has active component` or `has accessory component` SHALL NOT offer `part of` a protein complex, and a row reached through `part of` SHALL NOT offer `has active component` or `has accessory component` a gene product. Other nesting, such as a biological process `part of` another biological process, SHALL remain available.

#### Scenario: Part of a complex
- **WHEN** the curator opens the menu on a gene product that is a part of a protein complex
- **THEN** "part of" (Protein Complex) is not offered

#### Scenario: Component of a complex
- **WHEN** the curator opens the menu on a gene product added to a protein complex as "has active component" or "has accessory component"
- **THEN** "part of" (Protein Complex) is not offered

### Requirement: Protein complex rows offer component relations
A protein complex row, in the create form and in the activity table, SHALL show a "+" button instead of the ellipsis menu, offering only "has active component" (Gene Product) and "has accessory component" (Gene Product), in that order. "has part" MUST NOT be offered. Each part added SHALL be labelled "(Protein Complex) has active component (GP)" or "(Protein Complex) has accessory component (GP)" and saved with RO:0019005 or RO:0019006 respectively. An existing complex SHALL be recognised as a protein complex even though it is also a cellular component, so its parts load and display. (#257, #275, #311)

#### Scenario: Add complex parts
- **WHEN** the curator clicks "+" on the protein complex row and chooses "has active component", then "has accessory component"
- **THEN** a row labelled "(Protein Complex) has active component (GP)" and a row labelled "(Protein Complex) has accessory component (GP)" appear under the complex

#### Scenario: Save a new complex
- **WHEN** the curator fills a "Protein Complex Form" with one active and one accessory gene product and saves
- **THEN** the complex is saved with one "has active component" (RO:0019005) statement and one "has accessory component" (RO:0019006) statement to those gene products
- **AND** no "has part" statement is created

#### Scenario: Edit an existing complex
- **WHEN** the curator opens an existing protein complex activity
- **THEN** its component gene products are listed under the complex and its "+" offers "has active component" and "has accessory component" but not "has part"

#### Scenario: Add a part from the activity table
- **WHEN** the curator clicks "+" on the protein complex row in the activity table, chooses "has accessory component", picks a gene product and evidence and saves
- **THEN** the model gains a "has accessory component" (RO:0019006) statement from the complex to that gene product

### Requirement: Relation rows are labelled by edge and object
A row added under another row SHALL be labelled by relation and object, not category alone: "(MF) part of (BP)", "(MF) occurs in (CC)", "has input (Gene Product/Protein Complex)", "happens during (Biological Phase/Stage/Plant Stage)", "part of (BP)", "part of (CC/Cell/Anatomy/Organism)", "located in (CC)", "(GP) part of (Protein Complex)", "(Protein Complex) has active component (GP)", "(Protein Complex) has accessory component (GP)". The enabler row SHALL keep its section label, also when an existing activity is loaded.

#### Scenario: has input row label
- **WHEN** the curator adds "has input" to a molecular function
- **THEN** the new row is labelled "has input (Gene Product/Protein Complex)", distinct from the enabler's gene product row

## ADDED Requirements

### Requirement: has part is not recognised under a protein complex
A protein complex's "has part" statements, to a gene product or to another protein complex, SHALL NOT be loaded as part of the activity. They SHALL NOT appear under the complex in the activity table or the activity box, and SHALL count in the validation errors, so the curator fixes the model in the graph editor.

#### Scenario: Unmigrated complex
- **WHEN** the curator opens a model with a protein complex whose gene products are still joined by "has part"
- **THEN** those gene products are not listed under the complex
- **AND** the validation error count includes those statements

#### Scenario: Nested complex
- **WHEN** a model has a protein complex that "has part" another protein complex
- **THEN** the nested complex is not listed under the enabling complex
- **AND** the validation error count includes that statement
