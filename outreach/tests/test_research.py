from abu_outreach.db import upsert_company
from abu_outreach.research import analyse_page

HTML = """<html><head><meta name="viewport" content="width=device-width">
<script src="https://connect.facebook.net/en_US/fbevents.js"></script>
<script src="//js.hs-scripts.com/123.js"></script></head>
<body><h1>Now with 42 stores nationwide</h1>
<p>Acme opens new store in Leeds this spring.</p>
<a href="/demo">Book a demo</a>
<iframe src="https://www.youtube.com/embed/x"></iframe>
<a href="mailto:marketing@acme.com">marketing@acme.com</a> <a href="mailto:x@other.com">x</a>
</body></html>"""


def test_analyse_page_records_sourced_signals(conn):
    cid = upsert_company(conn, name="Acme", domain="acme.com", country="GB")
    analyse_page(conn, cid, "acme.com", "https://acme.com/", HTML)
    kinds = {r["kind"]: r for r in conn.execute("SELECT * FROM signals")}
    assert {"ad_pixel_meta", "martech_hubspot", "video_youtube", "locations", "expansion", "workflow_booking"} <= set(kinds)
    assert kinds["locations"]["value"] == "42"
    assert all(r["source_url"] == "https://acme.com/" for r in kinds.values())
    assert "site_no_mobile_viewport" not in kinds
    emails = [r["email"] for r in conn.execute("SELECT email FROM contacts")]
    assert emails == ["marketing@acme.com"]  # other domains are not attributed to the company
