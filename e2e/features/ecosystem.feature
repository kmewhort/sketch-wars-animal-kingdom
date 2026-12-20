Feature: Discover animals and learn their counters
  Background:
    Given two players at the drawing table

  Scenario: New arrivals are separated from personal discoveries
    When I browse the new animals
    Then the guide lists the expansion animals
    When I open my drawings
    Then the guide shows an empty collection

  Scenario: Experimenting with an opponent does not change a pending summon
    Given a Battle has started
    When Teal draws the frog
    Then Teal sees "Frog"
    When I inspect the elephant in the field guide
    And I try a practice clash against a bee in the forest
    Then the bee wins the practice clash
    When I close the sheet
    Then Teal sees "Frog"
    And Teal has 0 fighters
    And Teal can deploy

  Scenario: Practice uses the same quality bonuses and replay format as Battle
    When I browse the new animals
    And I compare a careful cat with a rushed cat
    Then the practice replay preserves both qualities and the habitat

  Scenario Outline: The new pack is recognized without a picker
    Given a Battle has started
    And the reader sees "<word>" at 0.93
    When Teal draws the frog
    Then Teal sees "<name>"
    And Teal can deploy
    When I press Q
    Then Teal has 1 fighters
    Examples:
      | word      | name      |
      | cat       | Cat       |
      | bat       | Bat       |
      | butterfly | Butterfly |
      | snail     | Snail     |
      | crab      | Crab      |
      | octopus   | Octopus   |
      | shark     | Shark     |
      | whale     | Whale     |
      | pig       | Pig       |

  Scenario: Existing players who cleared four chapters can access the new encounters
    Given I have completed four chapters
    When I reload the campaign
    Then the canopy and two more chapters are open

  @models
  Scenario: All new field guide examples work on the live reader
    Given a separate model endpoint is configured
    Then each new illustration is recognized as the advertised species
