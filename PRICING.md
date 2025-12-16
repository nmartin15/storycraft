# Story Builder - Pricing & Usage Limits

## Pricing Tiers

### Free Tier
- **Price**: $0/month
- **Generations**: 10 per month
- **Best for**: Testing the tool, trying it out
- **Value**: ~$1.50 in API costs (we absorb the cost)

### Basic Tier
- **Price**: $9/month
- **Generations**: 50 per month
- **Best for**: Casual writers, occasional projects
- **Value**: ~$7.50 in API costs + infrastructure
- **Break-even**: ~1.2x markup (covers costs with small margin)

### Pro Tier
- **Price**: $19/month
- **Generations**: 150 per month
- **Best for**: Active writers, multiple projects
- **Value**: ~$22.50 in API costs + infrastructure
- **Break-even**: ~0.85x (we take a small loss, but users get great value)
- **Sweet spot**: Best value for users, sustainable for us

### Unlimited Tier
- **Price**: $39/month
- **Generations**: 500 per month
- **Best for**: Professional writers, heavy usage
- **Value**: ~$75 in API costs + infrastructure
- **Break-even**: ~1.9x markup (profitable, great value)

## API Cost Analysis

### Per Generation Cost
- **Average input tokens**: ~2,000 tokens
- **Average output tokens**: ~1,500 tokens
- **GPT-4 pricing**: 
  - Input: $0.03 per 1K tokens = $0.06
  - Output: $0.06 per 1K tokens = $0.09
  - **Total per generation**: ~$0.15

### Monthly Costs by Tier
- **Free (10)**: $1.50/month
- **Basic (50)**: $7.50/month
- **Pro (150)**: $22.50/month
- **Unlimited (500)**: $75/month

## Usage Scenarios

### Typical User Workflow
1. **Quick Start**: Generate all 7 files = 7 generations
2. **Iteration**: Edit and regenerate each file 2-3 times = 14-21 generations
3. **Refinement**: Final passes on key files = 5-10 generations
4. **Total per story**: ~26-38 generations

### Generations Per Month
- **Free (10)**: Can complete ~0.3 stories (testing only)
- **Basic (50)**: Can complete ~1.5 stories comfortably
- **Pro (150)**: Can complete ~4-5 stories with iteration
- **Unlimited (500)**: Can complete ~13-15 stories

## Pricing Rationale

### Why These Limits?
- **10x value minimum**: Users get at least 10x the API cost in value
- **Sustainable**: Covers API costs + infrastructure + small profit
- **Competitive**: Comparable to other AI writing tools
- **Fair**: Heavy users pay more, casual users pay less

### Cost Structure
- **API costs**: 50-60% of revenue
- **Infrastructure**: 10-15% (servers, storage)
- **Support**: 5-10%
- **Profit margin**: 20-30%

## Recommendations

### Recommended Pricing Strategy
1. **Start with Pro tier as default**: $19/month for 150 generations
   - Best value for users (10x+ API cost value)
   - Sustainable for business
   - Most users will find this sufficient

2. **Offer annual discount**: 20% off = $15.83/month
   - Improves cash flow
   - Reduces churn
   - Better value for committed users

3. **Add usage-based top-ups**: $0.20 per additional generation
   - For users who occasionally exceed limits
   - Prevents frustration
   - Additional revenue stream

### Implementation Notes
- Track usage per user (database)
- Reset limits monthly (calendar month or 30-day rolling)
- Show usage in UI (X/150 generations used)
- Warn at 80% usage
- Allow upgrades mid-month (prorated)

## Future Considerations

### As Costs Change
- Monitor API pricing changes
- Adjust tiers if costs increase significantly
- Consider caching/optimization to reduce API calls

### Enterprise Tier
- **Price**: Custom (starting at $99/month)
- **Generations**: Unlimited
- **Features**: Team collaboration, priority support, custom templates
- **Best for**: Studios, agencies, production companies

