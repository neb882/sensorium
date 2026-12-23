"""What a shared link shows (`og:` tags of web/index.html and web/rate.html): a picture and a line, both the page's own."""

import re

import pytest
from PIL import Image

from conftest import ROOT

HOME = "https://neb882.github.io/sensorium/"


@pytest.mark.parametrize("name, address", [("index.html", HOME), ("rate.html", HOME + "rate.html")])
def test_a_shared_link_shows_a_picture_and_an_honest_line(name, address):
    head = (ROOT / "web" / name).read_text(encoding="utf-8").split("</head>")[0]
    tags = dict(re.findall(r'<meta (?:property|name)="((?:og|twitter):[a-z:_]+|description)" content="([^"]*)">', head))
    assert tags["og:url"] == address
    assert tags["og:title"] == re.search("<title>(.*)</title>", head).group(1)
    assert "approximation" in tags["description"] and tags["description"] == tags["og:description"]
    assert len(tags["description"]) <= 160 and tags["twitter:card"] == "summary_large_image" and tags["og:image:alt"]
    # The address of a card's picture has to be whole. It is the page's own, and the file behind it is the size the tags say.
    assert tags["og:image"].startswith(HOME)
    picture = ROOT / "web" / tags["og:image"].removeprefix(HOME)
    with Image.open(picture) as image:
        assert image.size == (int(tags["og:image:width"]), int(tags["og:image:height"])) == (1200, 630)
        assert getattr(image, "n_frames", 1) == 1  # a card is shown with no warning, so it never moves
    assert picture.stat().st_size < 400_000


def test_the_rating_page_names_no_substance_even_in_its_tags():
    # A sitting is blind: `namesIn` in web/tests/ratepagetools.mjs holds the page as it runs to the same, minutes later.
    text = (ROOT / "web/rate.html").read_text(encoding="utf-8")
    assert re.findall("psilocybin|lsd|dmt|ketamine|deliriant|psychedelic|dissociative", text, re.IGNORECASE) == []
