// @ts-nocheck
'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { createClient } from '@/lib/supabase/client'

type TabKey = 'themes' | 'segments' | 'sectors' | 'product_areas'

const TAB_CONFIG: { key: TabKey; label: string; table: string }[] = [
  { key: 'themes', label: 'Themes', table: 'themes' },
  { key: 'segments', label: 'Segments', table: 'segments' },
  { key: 'sectors', label: 'Sectors', table: 'sectors' },
  { key: 'product_areas', label: 'Product Areas', table: 'product_areas' },
]

interface TaxonomyItem {
  id: string
  name: string
  description: string | null
  finding_count?: number
  created_at: string
}

function useTaxonomy(table: string) {
  const fetcher = async () => {
    const supabase = createClient()
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .order('name', { ascending: true })
    if (error) throw error
    return data as TaxonomyItem[]
  }

  const { data, isLoading, error, mutate } = useSWR(`/admin/${table}`, fetcher)
  return { items: data ?? [], isLoading, error, mutate }
}

interface ItemRowProps {
  item: TaxonomyItem
  table: string
  onSave: () => void
}

function ItemRow({ item, table, onSave }: ItemRowProps) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(item.name)
  const [description, setDescription] = useState(item.description ?? '')
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from(table)
        .update({ name, description: description || null })
        .eq('id', item.id)
      if (error) throw error
      toast.success('Updated')
      setEditing(false)
      onSave()
    } catch {
      toast.error('Failed to update')
    } finally {
      setSaving(false)
    }
  }

  const canDelete = !item.finding_count || item.finding_count === 0

  async function handleDelete() {
    if (!canDelete) {
      toast.error(`Cannot delete: ${item.finding_count} findings linked`)
      return
    }
    if (!confirm(`Delete "${item.name}"?`)) return
    try {
      const supabase = createClient()
      const { error } = await supabase.from(table).delete().eq('id', item.id)
      if (error) throw error
      toast.success('Deleted')
      onSave()
    } catch {
      toast.error('Failed to delete')
    }
  }

  return (
    <div className="flex items-start gap-3 py-3 border-b border-gray-100 last:border-0">
      <div className="flex-1 min-w-0">
        {editing ? (
          <div className="space-y-2">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="text-sm"
              placeholder="Name"
            />
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="text-sm"
              placeholder="Description (optional)"
              rows={2}
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={save} disabled={saving || !name.trim()}>
                {saving ? 'Saving...' : 'Save'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setEditing(false)
                  setName(item.name)
                  setDescription(item.description ?? '')
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <>
            <p className="text-sm font-medium text-gray-800">{item.name}</p>
            {item.description && (
              <p className="text-xs text-gray-500 mt-0.5">{item.description}</p>
            )}
          </>
        )}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {item.finding_count !== undefined && (
          <Badge variant="secondary" className="text-[10px]">
            {item.finding_count} findings
          </Badge>
        )}
        {!editing && (
          <>
            <Button
              size="sm"
              variant="outline"
              className="text-xs h-7 px-2"
              onClick={() => setEditing(true)}
            >
              Edit
            </Button>
            <Button
              size="sm"
              variant="outline"
              className={`text-xs h-7 px-2 ${
                canDelete
                  ? 'text-red-500 border-red-200 hover:bg-red-50'
                  : 'text-gray-300 border-gray-100 cursor-not-allowed'
              }`}
              onClick={handleDelete}
              title={!canDelete ? `${item.finding_count} findings are linked` : undefined}
            >
              Delete
            </Button>
          </>
        )}
      </div>
    </div>
  )
}

interface AddFormProps {
  table: string
  onAdded: () => void
}

function AddForm({ table, onAdded }: AddFormProps) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleAdd() {
    if (!name.trim()) return
    setSaving(true)
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from(table)
        .insert({ name: name.trim(), description: description.trim() || null })
      if (error) throw error
      toast.success('Added')
      setName('')
      setDescription('')
      setOpen(false)
      onAdded()
    } catch {
      toast.error('Failed to add')
    } finally {
      setSaving(false)
    }
  }

  if (!open) {
    return (
      <Button
        size="sm"
        variant="outline"
        className="mt-3 w-full border-dashed text-gray-500"
        onClick={() => setOpen(true)}
      >
        + Add new
      </Button>
    )
  }

  return (
    <div className="mt-3 p-3 rounded-lg border border-dashed border-indigo-300 bg-indigo-50/30 space-y-2">
      <div className="space-y-1">
        <Label className="text-xs">Name</Label>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name"
          className="text-sm"
          autoFocus
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleAdd()
            if (e.key === 'Escape') setOpen(false)
          }}
        />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Description (optional)</Label>
        <Textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description"
          className="text-sm"
          rows={2}
        />
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={handleAdd} disabled={saving || !name.trim()}>
          {saving ? 'Adding...' : 'Add'}
        </Button>
        <Button size="sm" variant="outline" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

function TaxonomyTab({ tabKey, table }: { tabKey: TabKey; table: string }) {
  const { items, isLoading, mutate } = useTaxonomy(table)

  return (
    <div>
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="text-sm text-gray-400 text-center py-6">
          No {tabKey} defined yet. Add your first one below.
        </p>
      ) : (
        <div>
          {items.map((item) => (
            <ItemRow key={item.id} item={item} table={table} onSave={() => mutate()} />
          ))}
        </div>
      )}
      <AddForm table={table} onAdded={() => mutate()} />
    </div>
  )
}

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('themes')
  const activeConfig = TAB_CONFIG.find((t) => t.key === activeTab)!

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Taxonomy Management</h1>
        <p className="text-sm text-gray-500 mt-1">
          Manage themes, segments, sectors, and product areas used to tag research findings.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-lg w-fit">
        {TAB_CONFIG.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              activeTab === tab.key
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{activeConfig.label}</CardTitle>
        </CardHeader>
        <CardContent>
          <TaxonomyTab key={activeTab} tabKey={activeTab} table={activeConfig.table} />
        </CardContent>
      </Card>
    </div>
  )
}
