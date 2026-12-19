# Timecodes align voiceover to the two independent camera tracks.
roles = {"narrator": "Sarah", "model": "George"}
main = [
    (0.56, "What can you do with half a billion parameters, and a quiet forest?"),
    (5.52, "Let's find out."),
    (7.78, "Open Sloth Terminal. Press F two."),
    (11.27, "Pick Qwen. It's running on a CPU."),
    (15.3, "Ask for three lines about the moon."),
    (
        19.54,
        "Moonlight dances on the forest floor.\nSilent shadows stretch, moon’s glow.\nPeace in the stillness.",
        "model",
    ),
    (27.74, "Now let's teach it something."),
    (30.40, "Four examples, a LoRA adapter, and one training step."),
    (35.92, "There's our checkpoint."),
    (39.24, "Now test the base model. Three questions. Three exact matches."),
    (45.88, "Merge the adapter, pack it into four bits, and load it right back in."),
    (52.14, "What's the capital of Japan?"),
    (54.48, "Tokyo.", "model"),
    (56.24, "Press F three to explore Unsloth Studio."),
    (60.83, "Search across datasets, images, audio, and video."),
    (66.22, "Sloth Terminal."),
    (68.22, "Your next run starts here."),
]
remote = [
    (0.08, "Studio can run anywhere."),
    (1.96, "Name your server. Choose how to sign in."),
    (5.01, "Pick a loaded model, and ask a question."),
    (8.96, "Mars.", "model"),
    (10.22, "Check your training runs and checkpoints."),
    (13.04, "F three opens the server's API."),
    (16.05, "Find the model list. Review the request. Send it."),
    (19.87, "Here's the live response."),
    (22.05, "And your chat is right where you left it."),
]


def script(text):
    return (
        text.replace("Qwen", "Kwen")
        .replace("LoRA", "Lora")
        .replace("CPU", "C P U")
        .replace("API", "A P I")
        .replace("’", "'")
    )


def pieces():
    for name, lines in [("film", main), ("link", remote)]:
        for i, (t, caption, *override) in enumerate(lines):
            speaker = override[0] if override else "narrator"
            yield {
                "id": name + "-" + str(i).zfill(2),
                "start": t,
                "caption": caption,
                "speaker": roles[speaker],
                "text": script(caption),
            }


def jobs():
    all_lines = list(pieces())
    groups = [
        ("opening", all_lines[:5]),
        ("poem", all_lines[5:6]),
        ("training", all_lines[6:12]),
        ("tokyo", all_lines[12:13]),
        ("directory", all_lines[13:17]),
        ("studio", all_lines[17:20]),
        ("mars", all_lines[20:21]),
        ("response", all_lines[21:]),
    ]
    for name, lines in groups:
        assert len({x["speaker"] for x in lines}) == 1
        yield (
            name,
            lines,
            {
                "voice": lines[0]["speaker"],
                "text": "\n\n".join(x["text"] for x in lines),
                "stability": 0.5,
                "language_code": "en",
                "timestamps": True,
            },
        )


if __name__ == "__main__":
    for name, lines, job in jobs():
        print(name, job["voice"], len(job["text"]))
    print("characters", sum(len(job["text"]) for _, _, job in jobs()))
