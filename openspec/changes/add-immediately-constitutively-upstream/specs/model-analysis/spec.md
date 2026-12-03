# Spec Delta

## MODIFIED Requirements

### Requirement: No causal relations check
The "No causal relations" check SHALL select every activity unit that has no causal relation to another activity unit. A causal relation is one of: causally upstream of (and its positive/negative effect and "or within" forms), immediately constitutively upstream of, positively/negatively regulates, directly/indirectly positively/negatively regulates, provides input for, removes input for. Chemicals MUST NOT be selected.

#### Scenario: Unit linked only to a chemical
- **WHEN** activity units A and B each only have output chemical X and nothing else
- **THEN** "No causal relations" selects A and B
- **AND** X is not selected

#### Scenario: Units joined by a causal relation
- **WHEN** A directly positively regulates B and neither has any other relation
- **THEN** neither A nor B is selected

#### Scenario: Units joined by immediately constitutively upstream of
- **WHEN** A is immediately constitutively upstream of B and neither has any other relation
- **THEN** neither A nor B is selected

#### Scenario: Non-causal relation between units
- **WHEN** A and B are joined only by a relation outside the causal list, such as plain "regulates"
- **THEN** both A and B are selected

#### Scenario: Units joined only by the old constitutively upstream of
- **WHEN** A is constitutively upstream of B (RO:0012009) and neither has any other relation
- **THEN** both A and B are selected
