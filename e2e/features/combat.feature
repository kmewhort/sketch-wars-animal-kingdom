Feature: Visible close combat
  Background:
    Given two players at the drawing table

  Scenario Outline: A strike lands on the damage tick and scrubs deterministically
    When I inspect <attacker> fighting <defender> in practice
    Then the first hit shows a contact flash
    And rewinding and replaying reproduces that impact

    Examples:
      | attacker  | defender |
      | Tiger     | Bear     |
      | Crocodile | Zebra    |
      | Kangaroo  | Dog      |
      | Ant       | Elephant |
      | Bee       | Turtle   |
      | Spider    | Ant      |
