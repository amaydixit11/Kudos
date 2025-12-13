"use client"

import { useBalance, useTransactions } from "@/lib/queries/hooks/useTokens"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TrendingUp, TrendingDown, Wallet, ArrowUpRight, ArrowDownRight, Coins, Sparkles, Flame } from "lucide-react"
import { formatDistanceToNow } from "date-fns"

export default function WalletPage() {
  const { data: balance, isLoading: isLoadingBalance } = useBalance()
  const { data: historyData, isLoading: isLoadingHistory } = useTransactions()

  if (isLoadingBalance) {
    return (
      <div className="py-8 space-y-4">
        <Skeleton className="h-48 bg-slate-800/50" />
        <Skeleton className="h-80 bg-slate-800/50" />
      </div>
    )
  }

  const transactions = historyData?.transactions || []

  return (
    <div className="py-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Wallet</h1>
        <p className="text-slate-400 mt-1">Manage your tokens and view history</p>
      </div>

      {/* Balance Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Current Balance - Hero Card */}
        <Card className="p-6 bg-gradient-to-br from-violet-600 to-purple-700 border-0 shadow-xl shadow-violet-500/20 md:col-span-1">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-violet-100 text-sm font-medium mb-1">Current Balance</p>
              <p className="text-4xl font-bold text-white">{balance?.token_balance?.toFixed(1)}</p>
              <p className="text-violet-200 text-sm mt-1">tokens</p>
            </div>
            <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
              <Wallet className="w-6 h-6 text-white" />
            </div>
          </div>
        </Card>

        {/* Earned */}
        <Card className="p-6 bg-slate-900/60 border-slate-800/80">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-slate-400 text-sm font-medium mb-1">Total Earned</p>
              <p className="text-3xl font-bold text-green-400">{balance?.tokens_earned_lifetime?.toFixed(1)}</p>
            </div>
            <div className="w-10 h-10 bg-green-500/20 rounded-xl flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-green-400" />
            </div>
          </div>
        </Card>

        {/* Spent */}
        <Card className="p-6 bg-slate-900/60 border-slate-800/80">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-slate-400 text-sm font-medium mb-1">Total Spent</p>
              <p className="text-3xl font-bold text-orange-400">{balance?.tokens_spent_lifetime?.toFixed(1)}</p>
            </div>
            <div className="w-10 h-10 bg-orange-500/20 rounded-xl flex items-center justify-center">
              <TrendingDown className="w-5 h-5 text-orange-400" />
            </div>
          </div>
        </Card>
      </div>

      {/* Tabs Section */}
      <Card className="p-6 bg-slate-900/60 border-slate-800/80">
        <Tabs defaultValue="transactions" className="w-full">
          <TabsList className="grid w-full grid-cols-2 bg-slate-800/50 border border-slate-700/50 p-1 rounded-xl mb-6">
            <TabsTrigger 
              value="transactions"
              className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-violet-600 data-[state=active]:to-purple-600 data-[state=active]:text-white transition-all"
            >
              History
            </TabsTrigger>
            <TabsTrigger 
              value="breakdown"
              className="rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-violet-600 data-[state=active]:to-purple-600 data-[state=active]:text-white transition-all"
            >
              Economy
            </TabsTrigger>
          </TabsList>

          <TabsContent value="transactions" className="space-y-3">
            {isLoadingHistory ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-16 bg-slate-800/50" />
                ))}
              </div>
            ) : transactions.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Coins className="w-8 h-8 text-slate-500" />
                </div>
                <p className="text-slate-400">No transactions yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {transactions.map((tx: any) => {
                  const createdAt = new Date(tx.created_at)
                  const timeAgo = formatDistanceToNow(createdAt, { addSuffix: true })
                  const isSpent = tx.tokens_spent > 0

                  return (
                    <div
                      key={tx.transaction_id}
                      className="flex justify-between items-center p-4 bg-slate-800/50 rounded-xl hover:bg-slate-800 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isSpent ? 'bg-orange-500/20' : 'bg-green-500/20'}`}>
                          {isSpent ? (
                            <ArrowUpRight className="w-5 h-5 text-orange-400" />
                          ) : (
                            <ArrowDownRight className="w-5 h-5 text-green-400" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-white">
                            {isSpent ? "Spent on" : "Received from"} {tx.target_type === "post" ? "Post" : "Comment"}
                          </p>
                          <p className="text-sm text-slate-500">{timeAgo}</p>
                        </div>
                      </div>
                      <p className={`font-bold text-lg ${isSpent ? "text-orange-400" : "text-green-400"}`}>
                        {isSpent ? "-" : "+"}
                        {Math.abs(tx.tokens_spent).toFixed(1)}
                      </p>
                    </div>
                  )
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="breakdown" className="space-y-6">
            {/* Distribution Visual */}
            <div>
              <h3 className="text-lg font-semibold text-white mb-4">Token Distribution</h3>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-slate-300 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-green-400" />
                      Creator Earnings
                    </span>
                    <span className="font-bold text-green-400">60%</span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-3">
                    <div className="bg-gradient-to-r from-green-500 to-emerald-500 h-3 rounded-full" style={{ width: "60%" }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-slate-300 flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-violet-400" />
                      Government Pool
                    </span>
                    <span className="font-bold text-violet-400">30%</span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-3">
                    <div className="bg-gradient-to-r from-violet-500 to-purple-500 h-3 rounded-full" style={{ width: "30%" }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-slate-300 flex items-center gap-2">
                      <Flame className="w-4 h-4 text-orange-400" />
                      Burned (Deflationary)
                    </span>
                    <span className="font-bold text-orange-400">10%</span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-3">
                    <div className="bg-gradient-to-r from-orange-500 to-red-500 h-3 rounded-full" style={{ width: "10%" }} />
                  </div>
                </div>
              </div>
            </div>

            {/* Economy Info */}
            <Card className="p-5 bg-slate-800/50 border-slate-700/50">
              <h3 className="font-semibold text-white mb-3 flex items-center gap-2">
                <Coins className="w-5 h-5 text-violet-400" />
                How Kudos Economy Works
              </h3>
              <ul className="space-y-2 text-sm text-slate-300">
                <li className="flex items-start gap-2">
                  <span className="text-violet-400">•</span>
                  Earn tokens when others support your content
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-violet-400">•</span>
                  Spend tokens to support content you love
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-violet-400">•</span>
                  First 2 comments per day are free
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-violet-400">•</span>
                  First post per day is free
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-violet-400">•</span>
                  Receive weekly stipend for being active
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-violet-400">•</span>
                  Token value decays on inactive content
                </li>
              </ul>
            </Card>
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  )
}
