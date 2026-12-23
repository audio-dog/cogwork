# The composer: commands, Skills, chips, quotes, previews and drafts

This area is what a person puts into a message beside plain text, and what the composer keeps for the
person. It has the two menus that open with `/` and `$`, the chips for context and for quotes, the return
of an earlier message, the previews of files, images and videos, and the text that a person did not send
yet. The text field itself, the attachments, and the mentions with `@` and `#` are in the area
`composer-input-mentions`. The controls bar, the send key and the sent message are in the area
`composer-send`.

The words are those of the glossaries. A **Skill** is a procedure that a Harness loads. A **chip** is a
small part in the text that stands for a file, a thread, a Skill, a pull request or a quote.

## Slash commands

A person controls the thread and the Harness from the keyboard, with no search for a button.

<!-- decisions:features CO-10 -->
<!-- decisions:end -->

## The Skills menu

A person tells the agent which procedure to use, and does not depend on the choice of the model.

<!-- decisions:features CO-11 -->
<!-- decisions:end -->

## Context chips

A chip gives the agent the exact thing that the person talks about, and it keeps the message short.

<!-- decisions:features CO-12 -->
<!-- decisions:end -->

## Quote selected text

A long reply has many statements. A quote shows the agent which one the person answers.

<!-- decisions:features CO-13 -->
<!-- decisions:end -->

## Recall a sent prompt

A person often sends almost the same message again.

<!-- decisions:features CO-14 -->
<!-- decisions:end -->

## The preview of an attached file

A person looks into a file before or after the send, and does not leave Cogwork. Most of this surface has
no UI prototype, so the lines about its controls come from the UI of t3code (CD-04).

<!-- decisions:features CO-18 -->
<!-- decisions:end -->

## The preview of an image or a video

A picture in the conversation is small. The preview shows it in full. The prototype has images only, so
the lines about videos and about the menu of the media come from the UI of t3code (CD-04).

<!-- decisions:features CO-19 -->
<!-- decisions:end -->

## Drafts

A person moves between threads while a message is not complete.

<!-- decisions:features CO-20 -->
<!-- decisions:end -->

## Not in this spec

<!-- decisions:out-of-scope CO-15, CO-16, CO-17 -->
<!-- decisions:end -->
