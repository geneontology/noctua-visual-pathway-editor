# Spec Delta

## MODIFIED Requirements

### Requirement: Decision tree resolves the relation
The dialog SHALL resolve the answers to one relation and show its label under "Suggested Causal Relation", or "No valid relation" when the answers do not resolve. Mapping: Constitutively Upstream → immediately constitutively upstream of; Provides Input For → directly provides input for; Removes Input For → removes input for; Undetermined → causally upstream of, positive/negative effect; Product → has output; Substrate → has input.

#### Scenario: Fixed relationships
- **WHEN** the curator selects Constitutively Upstream, Provides Input For, Removes Input For or Product
- **THEN** the suggested causal relation is "immediately constitutively upstream of" (RO:0019004), "directly provides input for" (RO:0002413), "removes input for" (RO:0012010) or "has output" (RO:0002234) respectively

#### Scenario: Undetermined with a direction
- **WHEN** the curator selects Undetermined and Positive, or Undetermined and Negative
- **THEN** the suggested causal relation is "causally upstream of, positive effect" (RO:0002304) or "causally upstream of, negative effect" (RO:0002305)

### Requirement: Relation line appearance
Each relation line SHALL be labelled with its relation and coloured by effect: green for positive effects (positively regulates family, causally upstream of positive effect, small molecule activator), red for negative ones, grey for neutral causal relations (causally upstream of, constitutively upstream of, immediately constitutively upstream of, provides/removes input for), black otherwise. A line with no evidence SHALL show a no-evidence marker.

#### Scenario: Negative relation without evidence
- **WHEN** the model has "A directly negatively regulates B" with no evidence
- **THEN** the line from A to B is red, labelled "directly negatively regulates", and shows the no-evidence marker

#### Scenario: Immediately constitutively upstream line
- **WHEN** the model has "A immediately constitutively upstream of B"
- **THEN** the line from A to B is grey and labelled "immediately constitutively upstream of"
