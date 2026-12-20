Feature: Private phone controllers and host safety
  Background:
    Given two players at the drawing table

  Scenario: A phone holds private ink until the host accepts a launch
    Given a phone is connected
    When the phone sketches a frog
    Then the screen has no phone ink
    When the phone deploys
    Then Teal has 1 fighters
    And the phone pad clears

  Scenario: A lost phone pauses the table
    Given a phone is connected
    When the first phone disconnects
    Then the match is paused

  Scenario: A full room rejects a third phone
    Given two phones are connected
    When a third phone tries to join
    Then the extra phone is rejected

  Scenario: Malformed strokes are refused before inference
    Then the server rejects malformed ink

  Scenario: A controller cannot use an unknown session
    When a third phone tries to join
    Then the extra phone is rejected

  @models
  Scenario: The live server reads a real pen trajectory and paints a texture
    Given a separate model endpoint is configured
    Then the animal reader and painter are ready
    And the recognizer identifies a bee
    And ControlNet returns a decodable image

  Scenario: Two phones can deploy simultaneously but never control the opposite slot
    Given two phones are connected
    When both phones deploy
    Then Teal has 1 fighters
    And Coral has 1 fighters

  Scenario: Room join codes expire with their host
    Given a phone is connected
    When the host leaves the match
    And a third phone tries to join
    Then the extra phone is rejected

  Scenario: Render jobs accept supported species names only
    Then the server rejects a free-form prompt

  @models
  Scenario: Real recognition runs through a browser from ink to deployment
    Given a separate model endpoint is configured
    When I load a real GPU-backed table and draw the bee
    Then the Bee label comes back from the real model
    And it can be deployed without selecting a label

  @models
  Scenario: An ant can be recognized and deployed with the animal reader
    Given a separate model endpoint is configured
    When I load a real GPU-backed table and draw the ant
    Then the Ant label comes back from the real model
    And it can be deployed without selecting a label
