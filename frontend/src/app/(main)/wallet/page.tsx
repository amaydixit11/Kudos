"use client"

import { useBalance, useTransactionHistory } from "@/lib/hooks/useTokens"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TrendingUp, TrendingDown, Zap } from "lucide-react"
import { formatDistanceToNow } from "date-fns"

export default function WalletPage() {
  const { data: balanceData, isLoading: isLoadingBalance } = useBalance()
  const { data: historyData, isLoading: isLoadingHistory } = useTransactionHistory()

  const balance = balanceData?.data

  if (isLoadingBalance) {
    return (
      <div className="container-main max-w-4xl py-8">
        <Skeleton className="h-64" />
      </div>
    )
  }

  const transactions = historyData?.data?.transactions || []

  return (
    <div className="container-main max-w-4xl py-8 space-y-8">
      <div>
        <h1 className="text-4xl font-bold">Wallet</h1>
        <p className="text-muted mt-2">Manage your tokens and view transaction history</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-6 border-l-4 border-l-primary">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted mb-1">Current Balance</p>
              <p className="text-3xl font-bold text-primary">{balance?.token_balance?.toFixed(2)}</p>
            </div>
            <Zap className="w-8 h-8 text-primary opacity-20" />
          </div>
        </Card>

        <Card className="p-6 border-l-4 border-l-success">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted mb-1">Earned (Lifetime)</p>
              <p className="text-3xl font-bold text-success">{balance?.tokens_earned_lifetime?.toFixed(2)}</p>
            </div>
            <TrendingUp className="w-8 h-8 text-success opacity-20" />
          </div>
        </Card>

        <Card className="p-6 border-l-4 border-l-error">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted mb-1">Spent (Lifetime)</p>
              <p className="text-3xl font-bold text-error">{balance?.tokens_spent_lifetime?.toFixed(2)}</p>
            </div>
            <TrendingDown className="w-8 h-8 text-error opacity-20" />
          </div>
        </Card>
      </div>

      <Card className="p-6">
        <Tabs defaultValue="transactions" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="transactions">Transaction History</TabsTrigger>
            <TabsTrigger value="breakdown">Breakdown</TabsTrigger>
          </TabsList>

          <TabsContent value="transactions" className="space-y-4 mt-6">
            {isLoadingHistory ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-16 rounded-lg" />
                ))}
              </div>
            ) : transactions.length === 0 ? (
              <p className="text-muted text-center py-8">No transactions yet</p>
            ) : (
              <div className="space-y-3">
                {transactions.map((tx: any) => {
                  const createdAt = new Date(tx.created_at)
                  const timeAgo = formatDistanceToNow(createdAt, { addSuffix: true })
                  const isSpent = tx.tokens_spent > 0

                  return (
                    <div
                      key={tx.transaction_id}
                      className="flex justify-between items-center p-4 bg-muted rounded-lg hover:bg-border transition-colors"
                    >
                      <div className="flex-1">
                        <p className="font-medium">
                          {isSpent ? "Spent on" : "Received from"} {tx.target_type === "post" ? "Post" : "Comment"}
                        </p>
                        <p className="text-sm text-muted">{timeAgo}</p>
                      </div>
                      <div className="text-right">
                        <p className={`font-bold text-lg ${isSpent ? "text-error" : "text-success"}`}>
                          {isSpent ? "-" : "+"}
                          {Math.abs(tx.tokens_spent).toFixed(2)}
                        </p>
                        {!isSpent && tx.can_unlike_until && (
                          <p className="text-xs text-muted">
                            Can unlike until {new Date(tx.can_unlike_until).toLocaleTimeString()}
                          </p>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="breakdown" className="space-y-6 mt-6">
            <div className="space-y-4">
              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="font-medium">Creator Earnings</span>
                  <span className="text-lg font-bold text-primary">{(balance?.tokens_earned_lifetime || 0) * 0.6}</span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div className="bg-primary h-2 rounded-full" style={{ width: "60%" }} />
                </div>
                <p className="text-xs text-muted mt-1">60% of earnings from content</p>
              </div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="font-medium">Government Pool</span>
                  <span className="text-lg font-bold text-accent">{(balance?.tokens_earned_lifetime || 0) * 0.3}</span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div className="bg-accent h-2 rounded-full" style={{ width: "30%" }} />
                </div>
                <p className="text-xs text-muted mt-1">30% goes to government pool</p>
              </div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="font-medium">Burned</span>
                  <span className="text-lg font-bold text-muted">{(balance?.tokens_earned_lifetime || 0) * 0.1}</span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div className="bg-muted h-2 rounded-full" style={{ width: "10%" }} />
                </div>
                <p className="text-xs text-muted mt-1">10% burned (deflationary)</p>
              </div>
            </div>

            <Card className="p-4 bg-muted border-l-4 border-l-primary">
              <h3 className="font-semibold mb-2">Token Economy</h3>
              <ul className="space-y-2 text-sm text-muted">
                <li>• Earn tokens when others spend on your content</li>
                <li>• Spend tokens to support content you love</li>
                <li>• First 2 comments per day are free</li>
                <li>• Tokens decay over time if not engaged</li>
                <li>• Weekly stipend for active users</li>
              </ul>
            </Card>
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  )
}
