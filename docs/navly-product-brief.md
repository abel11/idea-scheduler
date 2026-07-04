# Navly Product Brief

## One-line concept

Navly is an AI semantic shopping and catalogue search experience: Pinterest-style discovery, shopping-site inventory, and ChatGPT-style refinement in one place.

## Problem

Catalogue and content aggregation sites usually make users translate intent into filters, keywords, and category trees. That works for known-item search, but breaks down for open-ended queries such as:

- "Best watches under 1,000"
- "Best underwear for men"
- "Comfortable shoes for walking all day"
- "Minimal desks for a small apartment"

Users want a concise answer, relevant items from trusted catalogues, and the ability to refine the result conversationally.

## Target users

### Consumer experiment

Start as a destination website for shoppers who want AI-assisted discovery across catalogues, reviews, and curated product lists.

### Future B2B customer

After proving consumer behavior, package the search and chat layer as an SDK/API for:

- Retail catalogues
- Marketplace and affiliate sites
- Publisher buying guides
- Content aggregation products
- Vertical search engines

## Positioning

AI semantic search for catalogues: users describe what they need in natural language, Navly returns a ranked, explainable catalogue answer with products they can buy, save, and refine.

## Core user experience

1. User enters a natural-language shopping or catalogue query.
2. Navly retrieves matching catalogue items, reviews, metadata, and editorial content.
3. AI generates a recap explaining the top recommendations and tradeoffs.
4. User can ask follow-up questions to refine:
   - "Only leather straps"
   - "Show cheaper options"
   - "Prioritize durability"
   - "Avoid luxury brands"
5. User saves items to boards or collections.
6. User clicks through to buy or read more.

## Example flow: watches

Query: "Best watches under 1,000"

Result:

- AI summary of what matters in this price range: movement, materials, brand reputation, warranty, resale, water resistance, and style.
- Ranked product cards from catalogue sources.
- Short "why this fits" explanation per item.
- Follow-up prompts:
  - "Dress watches only"
  - "Automatic movement"
  - "Best value under 500"
  - "Compare top 3"

## Example flow: men's underwear

Query: "Best underwear for men"

Result:

- AI summary organized around fit, fabric, breathability, durability, and use case.
- Catalogue cards for everyday, athletic, premium, and budget picks.
- Follow-up prompts:
  - "Best for hot weather"
  - "No polyester"
  - "Boxer briefs only"
  - "Rank by comfort"

## MVP scope

### Website

- Natural-language search bar
- AI-generated answer recap
- Product/content cards with title, image, price, source, and reason
- Conversational refinement for the active result set
- Save items to lightweight collections
- Affiliate or outbound purchase links

### Catalogue ingestion

- Start with a small set of verticals and sources.
- Normalize title, image, price, brand, URL, category, attributes, and source metadata.
- Generate embeddings for item text and relevant content.
- Use hybrid retrieval: semantic vectors plus structured filters such as price, brand, category, and availability.

### Trust and explainability

- Show sources for each recommendation.
- Explain why each item appears.
- Flag unavailable or stale prices when detected.
- Avoid presenting generated claims as facts without source support.

## SDK/API direction

The long-term product can be an embeddable semantic catalogue search SDK:

- JavaScript widget for websites
- Search and chat API
- Catalogue ingestion API
- Embedding and indexing pipeline
- Result-ranking controls for merchants or publishers
- Analytics on queries, refinements, saves, and conversions

Potential SDK promise:

> Add AI-native product discovery to any catalogue without rebuilding your search stack.

## Differentiation

- Search starts from user intent, not exact product keywords.
- AI answer and catalogue results are presented together.
- Conversational refinement keeps context instead of forcing users back into filters.
- Saved collections make discovery feel closer to Pinterest than a one-off search box.
- B2C surface can validate demand before selling B2B infrastructure.

## Key risks

- Catalogue freshness, pricing accuracy, and affiliate data quality.
- Trust: users need to understand why items are recommended.
- Source coverage may be too thin unless the MVP picks narrow verticals.
- B2B SDK may require complex integrations, so the consumer site should prove query patterns first.
- Monetization must avoid degrading recommendation quality.

## Validation questions

- Which vertical has the strongest pain and easiest data access?
- Do users prefer a generated "best picks" answer or a visual grid first?
- Which refinements are most common after the first answer?
- Are users saving items, clicking out, or continuing to chat?
- Can Navly outperform Google/Pinterest/Amazon for open-ended buying intent?

## Suggested first wedge

Pick one high-intent vertical where comparison matters and the catalogue is manageable, such as watches, men's basics, home office furniture, or travel gear. Build a polished website around that wedge before expanding into general catalogue search.
