import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Alert } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { Segmented } from '@/src/core/ui/Segmented';
import { SkeletonRows } from '@/src/core/ui/SkeletonList';
import { useToast } from '@/src/core/ui/Toast';
import { showDialog } from '@/src/core/ui/DialogHost';
import { mapAxiosError } from '@/src/core/api/client';
import { formatDateShort } from '@/src/core/date';
import { COLORS, borderRadius, fontFamily, spacing } from '@/src/core/theme';
import {
  createSalesInvoice,
  createSalesOrder,
  fetchReceivables,
  listCustomerReceipts,
  listQuotations,
  listSalesInvoices,
  listSalesOrders,
  type CustomerReceipt,
  type QuotationSummary,
  type Receivable,
  type SalesInvoiceSummary,
  type SalesOrderSummary,
} from '@/src/tenants/wayfarer/api/sales-api';
import { formatMoney } from '@/src/tenants/wayfarer/lib/format';
import { StatusChip, type ChipTone } from '../shared/StatusChip';

type SalesView = 'invoices' | 'orders' | 'quotations' | 'receipts';

const VIEW_OPTIONS: { value: SalesView; label: string }[] = [
  { value: 'invoices', label: 'Invoices' },
  { value: 'orders', label: 'Orders' },
  { value: 'quotations', label: 'Quotes' },
  { value: 'receipts', label: 'Receipts' },
];

function statusTone(status: string | null): ChipTone {
  if (!status) return 'neutral';
  const value = status.toLowerCase();
  if (value === 'paid' || value === 'completed' || value === 'ordered') return 'success';
  if (value === 'overdue' || value === 'lost' || value === 'cancelled') return 'danger';
  if (value === 'unpaid' || value === 'to bill' || value === 'to deliver and bill') return 'warn';
  if (value === 'open' || value === 'to deliver') return 'info';
  return 'neutral';
}

export function SalesScreen({ embedded = false }: { embedded?: boolean } = {}) {
  const toast = useToast();
  const [view, setView] = useState<SalesView>('invoices');
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [invoices, setInvoices] = useState<SalesInvoiceSummary[]>([]);
  const [orders, setOrders] = useState<SalesOrderSummary[]>([]);
  const [quotations, setQuotations] = useState<QuotationSummary[]>([]);
  const [receivables, setReceivables] = useState<Receivable[]>([]);
  const [receivableTotal, setReceivableTotal] = useState(0);
  const [receipts, setReceipts] = useState<CustomerReceipt[]>([]);

  useFocusEffect(
    useCallback(() => {
      setReloadKey((value) => value + 1);
    }, []),
  );

  useEffect(() => {
    let active = true;
    if (view === 'invoices') {
      listSalesInvoices()
        .then((data) => {
          if (active) {
            setInvoices(data);
            setError(null);
          }
        })
        .catch((err) => {
          if (active) setError(mapAxiosError(err).message);
        })
        .finally(() => {
          if (active) {
            setLoading(false);
            setRefreshing(false);
          }
        });
    } else if (view === 'orders') {
      listSalesOrders()
        .then((data) => {
          if (active) {
            setOrders(data);
            setError(null);
          }
        })
        .catch((err) => {
          if (active) setError(mapAxiosError(err).message);
        })
        .finally(() => {
          if (active) {
            setLoading(false);
            setRefreshing(false);
          }
        });
    } else if (view === 'quotations') {
      listQuotations()
        .then((data) => {
          if (active) {
            setQuotations(data);
            setError(null);
          }
        })
        .catch((err) => {
          if (active) setError(mapAxiosError(err).message);
        })
        .finally(() => {
          if (active) {
            setLoading(false);
            setRefreshing(false);
          }
        });
    } else {
      Promise.all([fetchReceivables(), listCustomerReceipts()])
        .then((result) => {
          if (active) {
            setReceivables(result[0].invoices);
            setReceivableTotal(result[0].total);
            setReceipts(result[1]);
            setError(null);
          }
        })
        .catch((err) => {
          if (active) setError(mapAxiosError(err).message);
        })
        .finally(() => {
          if (active) {
            setLoading(false);
            setRefreshing(false);
          }
        });
    }
    return () => {
      active = false;
    };
  }, [view, reloadKey]);

  const switchView = (next: SalesView) => {
    setView(next);
    setLoading(true);
    setError(null);
    setReloadKey((value) => value + 1);
  };

  const invoiceOrder = (order: SalesOrderSummary) => {
    showDialog(
      'Create invoice for this order?',
      `Invoice ${order.customerName} for ${formatMoney(order.grandTotal)} from sales order ${order.id}.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Create invoice',
          onPress: async () => {
            setBusyId(order.id);
            try {
              const invoice = await createSalesInvoice({ salesOrder: order.id });
              toast.showSuccess(`Invoice ${invoice.id} created.`);
              switchView('invoices');
            } catch (err) {
              toast.showError(mapAxiosError(err).message);
            } finally {
              setBusyId(null);
            }
          },
        },
      ],
      { name: 'receipt-outline', tone: 'success' },
    );
  };

  const orderQuotation = (quote: QuotationSummary) => {
    showDialog(
      'Create sales order from this quotation?',
      `Create a sales order for ${quote.customerName} for ${formatMoney(quote.grandTotal)} from quotation ${quote.id}.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Create order',
          onPress: async () => {
            setBusyId(quote.id);
            try {
              const order = await createSalesOrder({
                quotation: quote.id,
                customer: quote.customer,
              });
              toast.showSuccess(`Sales order ${order.id} created.`);
              switchView('orders');
            } catch (err) {
              toast.showError(mapAxiosError(err).message);
            } finally {
              setBusyId(null);
            }
          },
        },
      ],
      { name: 'cart-outline', tone: 'success' },
    );
  };

  const body = (
    <>
      <Segmented<SalesView> value={view} options={VIEW_OPTIONS} onChange={switchView} />
      <View style={s.topRow}>
        {view === 'invoices' ? (
          <Button
            label="New invoice"
            iconLeft="add"
            size="sm"
            onPress={() => router.push('/invoice/new')}
            style={s.topButton}
          />
        ) : null}
        {view === 'orders' ? (
          <Button
            label="New order"
            iconLeft="add"
            size="sm"
            onPress={() => router.push('/order/new')}
            style={s.topButton}
          />
        ) : null}
        {view === 'quotations' ? (
          <Button
            label="New quotation"
            iconLeft="add"
            size="sm"
            onPress={() => router.push('/quotation/new')}
            style={s.topButton}
          />
        ) : null}
        {view === 'receipts' ? (
          <Button
            label="New receipt"
            iconLeft="add"
            size="sm"
            onPress={() => router.push('/receipt/new')}
            style={s.topButton}
          />
        ) : null}
        {!embedded ? (
          <Button
            label="Master data"
            iconLeft="file-tray-stacked-outline"
            size="sm"
            variant="outline"
            onPress={() => router.push('/(tabs)/master' as never)}
            style={s.topButton}
          />
        ) : null}
      </View>

      {error ? <Alert tone="danger">{error}</Alert> : null}
      {loading ? <SkeletonRows count={3} /> : null}

      {!loading && view === 'invoices' ? (
        invoices.length === 0 ? (
          <EmptyState
            icon="receipt-outline"
            title="No sales invoices"
            body="Create an invoice directly or from a sales order."
          />
        ) : (
          invoices.map((invoice) => (
            <View key={invoice.id} style={s.card}>
              <View style={s.rowTop}>
                <Text style={s.title} numberOfLines={1}>{invoice.customerName}</Text>
                <StatusChip label={invoice.status ?? 'Draft'} tone={statusTone(invoice.status)} dot={false} />
              </View>
              <Text style={s.meta} numberOfLines={1}>
                {[invoice.id, invoice.date ? formatDateShort(invoice.date) : null, invoice.dueDate ? `due ${formatDateShort(invoice.dueDate)}` : null]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              {invoice.projectName || invoice.project ? (
                <Text style={s.meta} numberOfLines={1}>{invoice.projectName ?? invoice.project}</Text>
              ) : null}
              <View style={s.amountRow}>
                <Text style={s.amount}>{formatMoney(invoice.grandTotal)}</Text>
                {invoice.outstandingAmount > 0.05 ? (
                  <Text style={s.outstanding}>Due {formatMoney(invoice.outstandingAmount)}</Text>
                ) : (
                  <Text style={s.meta}>Fully paid</Text>
                )}
              </View>
              {invoice.outstandingAmount > 0.05 && invoice.docstatus === 1 ? (
                <View style={s.actions}>
                  <Button
                    label="Record receipt"
                    size="sm"
                    iconLeft="cash-outline"
                    onPress={() =>
                      router.push({
                        pathname: '/receipt/new',
                        params: {
                          customer: invoice.customer,
                          invoice: invoice.id,
                          amount: String(invoice.outstandingAmount),
                        },
                      })
                    }
                    style={s.action}
                  />
                </View>
              ) : null}
            </View>
          ))
        )
      ) : null}

      {!loading && view === 'orders' ? (
        orders.length === 0 ? (
          <EmptyState
            icon="cart-outline"
            title="No sales orders"
            body="Create a sales order for a customer, optionally linked to an event."
          />
        ) : (
          orders.map((order) => (
            <View key={order.id} style={s.card}>
              <View style={s.rowTop}>
                <Text style={s.title} numberOfLines={1}>{order.customerName}</Text>
                <StatusChip label={order.status ?? 'Draft'} tone={statusTone(order.status)} dot={false} />
              </View>
              <Text style={s.meta} numberOfLines={1}>
                {[order.id, order.date ? formatDateShort(order.date) : null, order.deliveryDate ? `deliver ${formatDateShort(order.deliveryDate)}` : null]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              <Text style={s.meta} numberOfLines={1}>
                {order.projectName ?? order.project ?? 'No event linked'}
              </Text>
              <View style={s.amountRow}>
                <Text style={s.amount}>{formatMoney(order.grandTotal)}</Text>
                <Text style={s.meta}>{order.billingStatus ?? 'Not billed'}</Text>
              </View>
              {order.billingStatus !== 'Fully Billed' ? (
                <View style={s.actions}>
                  <Button
                    label="Create invoice"
                    size="sm"
                    iconLeft="receipt-outline"
                    loading={busyId === order.id}
                    onPress={() => invoiceOrder(order)}
                    style={s.action}
                  />
                </View>
              ) : null}
            </View>
          ))
        )
      ) : null}

      {!loading && view === 'quotations' ? (
        quotations.length === 0 ? (
          <EmptyState
            icon="document-outline"
            title="No quotations"
            body="Prepare a quotation for a customer, then turn it into a sales order."
          />
        ) : (
          quotations.map((quote) => (
            <View key={quote.id} style={s.card}>
              <View style={s.rowTop}>
                <Text style={s.title} numberOfLines={1}>{quote.customerName}</Text>
                <StatusChip label={quote.status ?? 'Draft'} tone={statusTone(quote.status)} dot={false} />
              </View>
              <Text style={s.meta} numberOfLines={1}>
                {[quote.id, quote.date ? formatDateShort(quote.date) : null, quote.validTill ? `valid to ${formatDateShort(quote.validTill)}` : null]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              <Text style={s.amount}>{formatMoney(quote.grandTotal)}</Text>
              {quote.status !== 'Ordered' && quote.status !== 'Lost' && quote.status !== 'Cancelled' ? (
                <View style={s.actions}>
                  <Button
                    label="Create order"
                    size="sm"
                    iconLeft="cart-outline"
                    loading={busyId === quote.id}
                    onPress={() => orderQuotation(quote)}
                    style={s.action}
                  />
                </View>
              ) : null}
            </View>
          ))
        )
      ) : null}

      {!loading && view === 'receipts' ? (
        <>
          <View style={s.hero}>
            <Text style={s.heroLabel}>Outstanding from customers</Text>
            <Text style={s.heroValue}>{formatMoney(receivableTotal)}</Text>
            <Text style={s.heroSub}>
              {receivables.length} open {receivables.length === 1 ? 'invoice' : 'invoices'}
            </Text>
          </View>
          {receivables.length > 0 ? (
            <>
              <Text style={s.sectionTitle}>Open invoices</Text>
              {receivables.map((invoice) => (
                <View key={invoice.id} style={s.card}>
                  <View style={s.rowTop}>
                    <Text style={s.title} numberOfLines={1}>{invoice.customerName}</Text>
                    <StatusChip label={invoice.status ?? 'Unpaid'} tone={statusTone(invoice.status)} dot={false} />
                  </View>
                  <Text style={s.meta} numberOfLines={1}>
                    {[invoice.id, invoice.dueDate ? `due ${formatDateShort(invoice.dueDate)}` : null, invoice.projectName]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                  <View style={s.amountRow}>
                    <Text style={s.outstanding}>Due {formatMoney(invoice.outstandingAmount)}</Text>
                    <Text style={s.meta}>of {formatMoney(invoice.grandTotal)}</Text>
                  </View>
                  <View style={s.actions}>
                    <Button
                      label="Record receipt"
                      size="sm"
                      iconLeft="cash-outline"
                      onPress={() =>
                        router.push({
                          pathname: '/receipt/new',
                          params: {
                            customer: invoice.customer,
                            invoice: invoice.id,
                            amount: String(invoice.outstandingAmount),
                          },
                        })
                      }
                      style={s.action}
                    />
                  </View>
                </View>
              ))}
            </>
          ) : null}
          <Text style={s.sectionTitle}>Recent receipts</Text>
          {receipts.length === 0 ? (
            <EmptyState
              icon="cash-outline"
              title="No customer receipts yet"
              body="Record money received from a customer, against an invoice or as an advance."
            />
          ) : (
            receipts.map((receipt) => (
              <View key={receipt.id} style={s.card}>
                <View style={s.rowTop}>
                  <Text style={s.title} numberOfLines={1}>{receipt.customerName}</Text>
                  <Text style={s.amount}>{formatMoney(receipt.amount)}</Text>
                </View>
                <Text style={s.meta} numberOfLines={1}>
                  {[receipt.id, receipt.date ? formatDateShort(receipt.date) : null, receipt.mode, receipt.reference ? `Ref ${receipt.reference}` : null]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
            ))
          )}
        </>
      ) : null}
    </>
  );

  if (embedded) {
    return (
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: spacing.gutter, paddingTop: spacing.sm, paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              setReloadKey((value) => value + 1);
            }}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        {body}
      </ScrollView>
    );
  }

  return (
    <Screen
      title="Sales"
      back
      onRefresh={() => setReloadKey((value) => value + 1)}
    >
      {body}
    </Screen>
  );
}

const s = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  topButton: { alignSelf: 'flex-start' },
  card: {
    backgroundColor: COLORS.soft,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    flex: 1,
    fontFamily: fontFamily.bold,
    fontSize: 16,
    lineHeight: 22,
    color: COLORS.ink,
  },
  meta: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  amountRow: {
    backgroundColor: COLORS.surface,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  amount: {
    fontFamily: fontFamily.monoBold,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.ink,
  },
  outstanding: {
    fontFamily: fontFamily.monoBold,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.danger,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  action: { flexGrow: 1, flexBasis: 140 },
  hero: {
    backgroundColor: COLORS.ink,
    borderRadius: borderRadius.xl,
    padding: 20,
    marginBottom: spacing.md,
  },
  heroLabel: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.heroMuted,
  },
  heroValue: {
    fontFamily: fontFamily.monoBold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
    color: COLORS.heroText,
    marginTop: 6,
  },
  heroSub: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.heroMuted,
    marginTop: 4,
  },
  sectionTitle: {
    fontFamily: fontFamily.bold,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.ink,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
});
