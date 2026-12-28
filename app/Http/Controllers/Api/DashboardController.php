<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\BranchStockBalance;
use App\Models\Transaction;
use App\Models\TransactionItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $branchId = null;
        $businessId = null;

        if ($user) {
            if ($user->isAdmin()) {
                $branchId = $request->filled('branch_id') ? $request->integer('branch_id') : null;
            } elseif (in_array($user->role, ['manager', 'staff'], true)) {
                $businessId = (int) $user->business_id;
                $branchId = $user->branch_id ? (int) $user->branch_id : null;
            } else {
                $businessId = (int) $user->business_id;
                if ($request->filled('branch_id')) {
                    $branchId = (int) Branch::query()
                        ->where('business_id', $businessId)
                        ->whereKey($request->integer('branch_id'))
                        ->firstOrFail()
                        ->id;
                }
            }
        }

        $todayStart = Carbon::today();
        $todayEnd = Carbon::today()->endOfDay();
        $weekStart = Carbon::today()->subDays(6)->startOfDay();

        $scopeTransactions = function ($query) use ($branchId, $businessId): void {
            if ($branchId !== null) {
                $query->where('branch_id', $branchId);
            } elseif ($businessId !== null) {
                $query->whereHas('branch', fn ($branchQuery) => $branchQuery->where('business_id', $businessId));
            }
        };

        $todayQuery = Transaction::query()
            ->whereIn('status', ['completed', 'paid'])
            ->whereBetween('created_at', [$todayStart, $todayEnd]);
        $scopeTransactions($todayQuery);

        $todaySales = (float) (clone $todayQuery)->sum('total');
        $todayTransactions = (int) (clone $todayQuery)->count();
        $todayItemsSold = (int) TransactionItem::query()
            ->whereHas('transaction', function ($query) use ($todayStart, $todayEnd, $scopeTransactions): void {
                $query->whereIn('status', ['completed', 'paid'])
                    ->whereBetween('created_at', [$todayStart, $todayEnd]);
                $scopeTransactions($query);
            })
            ->sum('quantity');
        $averageOrder = $todayTransactions > 0
            ? round($todaySales / $todayTransactions, 2)
            : 0.0;

        $salesByDateQuery = Transaction::query()
            ->select(DB::raw('DATE(created_at) as sale_date'), DB::raw('SUM(total) as total'))
            ->whereIn('status', ['completed', 'paid'])
            ->where('created_at', '>=', $weekStart);
        $scopeTransactions($salesByDateQuery);
        $salesByDate = $salesByDateQuery
            ->groupBy('sale_date')
            ->pluck('total', 'sale_date');

        $weeklySales = [];
        for ($i = 6; $i >= 0; $i--) {
            $date = Carbon::today()->subDays($i);
            $key = $date->toDateString();
            $weeklySales[] = [
                'date' => $key,
                'day' => $date->translatedFormat('D'),
                'total' => (float) ($salesByDate[$key] ?? 0),
            ];
        }

        $paymentQuery = Transaction::query()
            ->select('payment_method', DB::raw('SUM(total) as amount'), DB::raw('COUNT(*) as count'))
            ->whereIn('status', ['completed', 'paid'])
            ->whereBetween('created_at', [$todayStart, $todayEnd]);
        $scopeTransactions($paymentQuery);
        $paymentRows = $paymentQuery->groupBy('payment_method')->get();

        $paymentTotal = max((float) $paymentRows->sum('amount'), 0.0);
        $paymentMethods = $paymentRows->map(function ($row) use ($paymentTotal): array {
            $amount = (float) $row->amount;

            return [
                'method' => $row->payment_method,
                'amount' => $amount,
                'count' => (int) $row->count,
                'percent' => $paymentTotal > 0
                    ? (int) round(($amount / $paymentTotal) * 100)
                    : 0,
            ];
        })->values();

        $recentTransactionsQuery = Transaction::query()
            ->with(['user:id,name', 'branch:id,code,name', 'customer:id,name'])
            ->latest('created_at')
            ->limit(5);
        $scopeTransactions($recentTransactionsQuery);
        $recentTransactions = $recentTransactionsQuery->get();

        $lowStockItems = BranchStockBalance::query()
            ->with(['product:id,sku,name,business_id', 'branch:id,code,name,business_id'])
            ->whereHas('product')
            ->whereHas('branch', function ($branchQuery) use ($branchId, $businessId): void {
                if ($branchId !== null) {
                    $branchQuery->whereKey($branchId);
                } elseif ($businessId !== null) {
                    $branchQuery->where('business_id', $businessId);
                }
            })
            ->whereColumn('quantity', '<=', 'min_stock')
            ->orderBy('quantity')
            ->limit(5)
            ->get()
            ->map(fn (BranchStockBalance $bp): array => [
                'id' => $bp->id,
                'product_id' => $bp->product_id,
                'branch_id' => $bp->branch_id,
                'branch_name' => $bp->branch?->name,
                'sku' => $bp->product?->sku,
                'name' => $bp->product?->name,
                'stock' => (int) $bp->quantity,
                'min_stock' => (int) $bp->min_stock,
            ]);

        return response()->json([
            'branch_id' => $branchId,
            'summary' => [
                'today_sales' => $todaySales,
                'today_transactions' => $todayTransactions,
                'today_items_sold' => $todayItemsSold,
                'average_order' => $averageOrder,
            ],
            'weekly_sales' => $weeklySales,
            'payment_methods' => $paymentMethods,
            'recent_transactions' => $recentTransactions,
            'low_stock_items' => $lowStockItems,
        ]);
    }
}
