# Spec Delta

## MODIFIED Requirements

### Requirement: Decision tree resolves the relation
The dialog SHALL resolve the answers to one relation and show its label under "Suggested Causal Relation", or "No valid relation" when the answers do not resolve. Mapping: Immediately Constitutively Upstream → immediately constitutively upstream of; Provides Input For → directly provides input for; Removes Input For → removes input for; Undetermined → causally upstream of, positive/negative effect; Product → has output; Substrate → has input.

#### Scenario: Fixed relationships
- **WHEN** the curator selects Immediately Constitutively Upstream, Provides Input For, Removes Input For or Product
- **THEN** the suggested causal relation is "immediately constitutively upstream of" (RO:0019004), "directly provides input for" (RO:0002413), "removes input for" (RO:0012010) or "has output" (RO:0002234) respectively

#### Scenario: Undetermined with a direction
- **WHEN** the curator selects Undetermined and Positive, or Undetermined and Negative
- **THEN** the suggested causal relation is "causally upstream of, positive effect" (RO:0002304) or "causally upstream of, negative effect" (RO:0002305)

### Requirement: Relation line appearance
Each relation line SHALL be labelled with its relation and coloured by effect: green for positive effects (positively regulates family, causally upstream of positive effect, small molecule activator), red for negative ones, grey for neutral causal relations (causally upstream of, immediately constitutively upstream of, provides/removes input for), black otherwise. A line with no evidence SHALL show a no-evidence marker.

#### Scenario: Negative relation without evidence
- **WHEN** the model has "A directly negatively regulates B" with no evidence
- **THEN** the line from A to B is red, labelled "directly negatively regulates", and shows the no-evidence marker

#### Scenario: Immediately constitutively upstream line
- **WHEN** the model has "A immediately constitutively upstream of B"
- **THEN** the line from A to B is grey and labelled "immediately constitutively upstream of"

### Requirement: Relationship choices depend on what is connected
The relation dialog SHALL offer relationship choices by connector type. Activity unit to activity unit: Regulation, Immediately Constitutively Upstream, Provides Input For, Removes Input For, Undetermined. Activity unit to chemical: Product. Chemical to activity unit: Regulation, Substrate. Each choice SHALL show its description.

#### Scenario: Activity unit to activity unit
- **WHEN** the dialog opens for two activity units
- **THEN** the Relationship choices are Regulation, Immediately Constitutively Upstream, Provides Input For, Removes Input For and Undetermined

#### Scenario: Activity unit to chemical
- **WHEN** the dialog opens with an activity unit as source and a chemical as target
- **THEN** the only Relationship choice is Product

#### Scenario: Chemical to activity unit
- **WHEN** the dialog opens with a chemical as source and an activity unit as target
- **THEN** the Relationship choices are Regulation and Substrate

### Requirement: Effect direction and directness questions
The dialog SHALL show an Effect Direction choice (Positive, Negative) only for Regulation and Undetermined, with the hint "The mechanism regulation should be known, so it should be possible to pick the direction of the regulation." It SHALL show a Directness choice (Direct, Indirect) only for Regulation between two activity units.

#### Scenario: Regulation between activity units
- **WHEN** Regulation is selected for two activity units
- **THEN** both Effect Direction and Directness are shown

#### Scenario: Undetermined
- **WHEN** Undetermined is selected
- **THEN** Effect Direction is shown and Directness is hidden

#### Scenario: Relationship with a fixed relation
- **WHEN** Immediately Constitutively Upstream, Provides Input For, Removes Input For, Product or Substrate is selected
- **THEN** neither Effect Direction nor Directness is shown
