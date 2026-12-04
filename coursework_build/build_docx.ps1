$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path
$buildDirectory = Join-Path $root 'coursework_build'
$outputPath = Join-Path $root 'Курсова_робота_ОБД_Перегуда_П42.docx'
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
$document = $word.Documents.Add()
$selection = $word.Selection

$document.PageSetup.PaperSize = 7
$document.PageSetup.TopMargin = $word.CentimetersToPoints(2)
$document.PageSetup.BottomMargin = $word.CentimetersToPoints(2)
$document.PageSetup.LeftMargin = $word.CentimetersToPoints(2.5)
$document.PageSetup.RightMargin = $word.CentimetersToPoints(1)
$document.PageSetup.HeaderDistance = $word.CentimetersToPoints(1)
$document.PageSetup.FooterDistance = $word.CentimetersToPoints(1)
$normal = $document.Styles.Item(-1)
$normal.Font.Name = 'Times New Roman'
$normal.Font.NameBi = 'Times New Roman'
$normal.Font.Size = 14
$normal.Font.SizeBi = 14
$normal.ParagraphFormat.Alignment = 3
$normal.ParagraphFormat.FirstLineIndent = $word.CentimetersToPoints(1.25)
$normal.ParagraphFormat.LineSpacingRule = 2
$normal.ParagraphFormat.SpaceBefore = 0
$normal.ParagraphFormat.SpaceAfter = 0
$normal.ParagraphFormat.WidowControl = -1

foreach ($styleId in @(-2, -3, -4)) {
  $style = $document.Styles.Item($styleId)
  $style.Font.Name = 'Times New Roman'
  $style.Font.NameBi = 'Times New Roman'
  $style.Font.Size = 14
  $style.Font.SizeBi = 14
  $style.Font.Bold = -1
  $style.ParagraphFormat.FirstLineIndent = 0
  $style.ParagraphFormat.Alignment = 1
  $style.ParagraphFormat.SpaceBefore = 8
  $style.ParagraphFormat.SpaceAfter = 6
  $style.ParagraphFormat.KeepWithNext = -1
}
$document.Styles.Item(-3).ParagraphFormat.Alignment = 0
$document.Styles.Item(-4).ParagraphFormat.Alignment = 0

$frontMatter = $true
$coverPage = $true
$frontSeparatorCount = 0
$inCode = $false
$inTableOfContents = $false
$introStart = $null
$conclusionEnd = $null

function Get-PlainText([string]$text) {
  $plain = $text -replace '\*\*(.*?)\*\*', '$1'
  $plain = $plain -replace '`([^`]*)`', '$1'
  $plain = $plain -replace '\[(.*?)\]\((.*?)\)', '$1'
  return $plain
}

function Get-WordStyle([string]$styleName) {
  switch ($styleName) {
    'Normal' { return -1 }
    'Heading 1' { return -2 }
    'Heading 2' { return -3 }
    'Heading 3' { return -4 }
    default { throw "Невідомий стиль документа: $styleName" }
  }
}

function Add-Text([string]$text, [string]$styleName = 'Normal', [int]$alignment = 3, [bool]$code = $false, [bool]$cover = $false, [bool]$caption = $false) {
  $script:selection.Style = $script:document.Styles.Item((Get-WordStyle $styleName))
  $script:selection.ParagraphFormat.Alignment = $alignment
  if ($cover) {
    $script:selection.ParagraphFormat.FirstLineIndent = 0
    $script:selection.ParagraphFormat.LineSpacingRule = 0
    $script:selection.ParagraphFormat.SpaceAfter = 3
    $script:selection.Range.Font.Size = 14
    $script:selection.Range.Font.Bold = 0
    if ($text -match '^(КУРСОВА РОБОТА|Перегуда Михайло Сергійович|ЖИТОМИРСЬКИЙ АГРОТЕХНІЧНИЙ ФАХОВИЙ КОЛЕДЖ)$') {
      $script:selection.Range.Font.Bold = -1
    }
    if ($text -match '^«Розроблення бази даних') {
      $script:selection.Range.Font.Bold = -1
      $script:selection.Range.Font.Size = 13
    }
  } elseif ($code) {
    $script:selection.ParagraphFormat.FirstLineIndent = 0
    $script:selection.ParagraphFormat.LeftIndent = $script:word.CentimetersToPoints(0.3)
    $script:selection.ParagraphFormat.RightIndent = 0
    $script:selection.ParagraphFormat.LineSpacingRule = 0
    $script:selection.ParagraphFormat.SpaceAfter = 0
    $script:selection.Range.Font.Name = 'Consolas'
    $script:selection.Range.Font.NameBi = 'Consolas'
    $script:selection.Range.Font.Size = 10
    $script:selection.Range.Font.SizeBi = 10
  } elseif ($styleName -eq 'Normal') {
    $script:selection.ParagraphFormat.FirstLineIndent = $script:word.CentimetersToPoints(1.25)
    $script:selection.ParagraphFormat.LineSpacingRule = 2
    $script:selection.ParagraphFormat.SpaceAfter = 0
    $script:selection.Range.Font.Name = 'Times New Roman'
    $script:selection.Range.Font.NameBi = 'Times New Roman'
    $script:selection.Range.Font.Size = 14
  }
  if ($caption) {
    $script:selection.ParagraphFormat.FirstLineIndent = 0
    $script:selection.ParagraphFormat.LineSpacingRule = 0
    $script:selection.Range.Font.Size = 12
    $script:selection.Range.Font.Bold = -1
  }
  $textStart = $script:selection.Start
  if ($text.Length -gt 0) { $script:selection.TypeText($text) }
  if ($caption) {
    $captionRange = $script:document.Range($textStart, $textStart + $text.Length)
    $captionRange.Font.Name = 'Times New Roman'
    $captionRange.Font.NameBi = 'Times New Roman'
    $captionRange.Font.Size = 12
    $captionRange.Font.Bold = -1
    $captionRange.ParagraphFormat.FirstLineIndent = 0
    $captionRange.ParagraphFormat.LineSpacingRule = 0
  }
  $script:selection.TypeParagraph()
}

function Add-PageBreak {
  $script:selection.InsertBreak(7)
}

function Add-SectionBreak {
  $script:selection.InsertBreak(2)
}

function Add-MarkdownTable([string[]]$rows) {
  $parsed = [System.Collections.Generic.List[object]]::new()
  foreach ($line in $rows) {
    if ($line -match '^\|\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?$') { continue }
    $cells = $line.Trim().Trim('|').Split('|') | ForEach-Object { (Get-PlainText $_.Trim()) }
    $parsed.Add([string[]]$cells)
  }
  if ($parsed.Count -eq 0) { return }
  $columnCount = 0
  foreach ($row in $parsed) {
    if ($row.Length -gt $columnCount) { $columnCount = $row.Length }
  }
  if (-not $columnCount) { return }
  $table = $script:document.Tables.Add($script:selection.Range, $parsed.Count, $columnCount)
  $table.Borders.Enable = 1
  $table.AutoFitBehavior(2)
  for ($rowIndex = 0; $rowIndex -lt $parsed.Count; $rowIndex++) {
    for ($columnIndex = 0; $columnIndex -lt $columnCount; $columnIndex++) {
      $value = if ($columnIndex -lt $parsed[$rowIndex].Length) { $parsed[$rowIndex][$columnIndex] } else { '' }
      $cell = $table.Cell($rowIndex + 1, $columnIndex + 1)
      $cell.Range.Text = $value
      $cell.Range.Font.Name = 'Times New Roman'
      $cell.Range.Font.NameBi = 'Times New Roman'
      $cell.Range.Font.Size = 10
      $cell.Range.ParagraphFormat.FirstLineIndent = 0
      $cell.Range.ParagraphFormat.LineSpacingRule = 0
      $cell.Range.ParagraphFormat.SpaceAfter = 0
      if ($rowIndex -eq 0) { $cell.Range.Font.Bold = -1 }
    }
  }
  $table.Rows.AllowBreakAcrossPages = 0
  $script:selection.SetRange($table.Range.End, $table.Range.End)
  $script:selection.TypeParagraph()
}

function Add-Image([string]$relativePath) {
  $localPath = $relativePath.Replace('/', '\')
  $imagePath = Join-Path $script:buildDirectory $localPath
  if (-not (Test-Path -LiteralPath $imagePath)) {
    throw "Не знайдено зображення: $imagePath"
  }
  $script:selection.ParagraphFormat.Alignment = 1
  $inline = $script:selection.InlineShapes.AddPicture($imagePath, $false, $true)
  $inline.LockAspectRatio = -1
  $inline.Width = $script:word.InchesToPoints(6.1)
  $script:selection.TypeParagraph()
}

function Add-CodeBlock([string[]]$codeLines) {
  $script:selection.Style = $script:document.Styles.Item(-1)
  $script:selection.ParagraphFormat.Alignment = 0
  $script:selection.ParagraphFormat.FirstLineIndent = 0
  $script:selection.ParagraphFormat.LeftIndent = $script:word.CentimetersToPoints(0.3)
  $script:selection.ParagraphFormat.RightIndent = 0
  $script:selection.ParagraphFormat.LineSpacingRule = 0
  $script:selection.ParagraphFormat.SpaceAfter = 0
  $script:selection.Range.Font.Name = 'Consolas'
  $script:selection.Range.Font.NameBi = 'Consolas'
  $script:selection.Range.Font.Size = 10
  $script:selection.Range.Font.SizeBi = 10
  $start = $script:selection.Start
  $script:selection.TypeText(($codeLines -join "`r"))
  $codeRange = $script:document.Range($start, $script:selection.Start)
  $codeRange.Font.Name = 'Consolas'
  $codeRange.Font.NameBi = 'Consolas'
  $codeRange.Font.Size = 10
  $codeRange.Font.SizeBi = 10
  $codeRange.ParagraphFormat.FirstLineIndent = 0
  $codeRange.ParagraphFormat.LeftIndent = $script:word.CentimetersToPoints(0.3)
  $codeRange.ParagraphFormat.RightIndent = 0
  $codeRange.ParagraphFormat.LineSpacingRule = 0
  $codeRange.ParagraphFormat.SpaceAfter = 0
  $script:selection.TypeParagraph()
}

$documentOrder = @(
  '01_front_matter.md',
  '02_intro_sec1.md',
  '03_sec2_sec3.md',
  '04_sec4_sec5.md',
  '05_sec6_sec7.md',
  '06_conclusions_refs.md',
  '07_appendices.md'
)

foreach ($fileName in $documentOrder) {
  $filePath = Join-Path $buildDirectory $fileName
  $lines = Get-Content -LiteralPath $filePath -Encoding utf8
  $lineIndex = 0
  while ($lineIndex -lt $lines.Count) {
    $line = [string]$lines[$lineIndex]
    if ($line -match '^```') {
      $lineIndex++
      $codeLines = [System.Collections.Generic.List[string]]::new()
      while ($lineIndex -lt $lines.Count -and ([string]$lines[$lineIndex]) -notmatch '^```') {
        $codeLines.Add([string]$lines[$lineIndex])
        $lineIndex++
      }
      if ($lineIndex -ge $lines.Count) { throw "Незакритий блок коду у файлі $fileName." }
      $lineIndex++
      Add-CodeBlock $codeLines.ToArray()
      continue
    }
    if ($line -match '^\s*$') {
      if ($coverPage -and $fileName -eq '01_front_matter.md') {
        $selection.ParagraphFormat.Alignment = 1
        $selection.Range.Font.Size = 7
        $selection.TypeParagraph()
      }
      $lineIndex++
      continue
    }
    if ($line -match '^---\s*$') {
      if ($fileName -eq '01_front_matter.md') {
        $frontSeparatorCount++
        if ($frontSeparatorCount -eq 2) {
          Add-SectionBreak
          $coverPage = $false
          $section = $document.Sections.Item($document.Sections.Count)
          $section.PageSetup.DifferentFirstPageHeaderFooter = 0
          $section.PageSetup.OddAndEvenPagesHeaderFooter = 0
          $footer = $section.Footers.Item(1)
          $footer.LinkToPrevious = $false
          $footer.Range.ParagraphFormat.Alignment = 1
          $footer.Range.Fields.Add($footer.Range, 33) | Out-Null
          $footer.PageNumbers.RestartNumberingAtSection = -1
          $footer.PageNumbers.StartingNumber = 3
        } else {
          Add-PageBreak
        }
      }
      $lineIndex++
      continue
    }
    if ($line -match '^!\[[^\]]*\]\(([^)]+)\)') {
      Add-Image $Matches[1]
      $lineIndex++
      continue
    }
    if ($line -match '^\|') {
      $tableLines = [System.Collections.Generic.List[string]]::new()
      while ($lineIndex -lt $lines.Count -and ([string]$lines[$lineIndex]) -match '^\|') {
        $tableLines.Add([string]$lines[$lineIndex])
        $lineIndex++
      }
      Add-MarkdownTable $tableLines.ToArray()
      continue
    }
    if ($line -match '^\*\*(Рисунок|Таблиця|Лістинг)') {
      $caption = Get-PlainText $line.Trim()
      Add-Text $caption 'Normal' 1 $false $false $true
      $lineIndex++
      continue
    }
    if ($line -match '^#{1,3}\s+(.+)$') {
      $headingMarker = $Matches[0]
      $headingText = Get-PlainText $Matches[1].Trim()
      if ($fileName -eq '01_front_matter.md' -and $headingText -eq 'Титульна сторінка') {
        $lineIndex++
        continue
      }
      $level = ($headingMarker -split '\s')[0].Length
      $styleName = "Heading $level"
      if ($level -eq 1 -and $fileName -ne '01_front_matter.md' -and $selection.Start -gt 1) {
        Add-PageBreak
      }
      if ($level -eq 1 -and $headingText -eq 'ВСТУП') {
        $script:introStart = $selection.Range.End
      }
      if ($level -eq 1 -and $headingText -eq 'ПЕРЕЛІК ДЖЕРЕЛ ПОСИЛАННЯ') {
        $script:conclusionEnd = $selection.Range.End
      }
      Add-Text $headingText $styleName 1 $false ($fileName -eq '01_front_matter.md' -and $coverPage)
      if ($headingText -eq 'ЗМІСТ') {
        $selection.Style = $document.Styles.Item(-1)
        $selection.ParagraphFormat.FirstLineIndent = 0
        $tocRange = $selection.Range
        $document.Fields.Add($tocRange, 13, '\o "1-3" \h \z \u', $true) | Out-Null
        $selection.SetRange($tocRange.End, $tocRange.End)
        $selection.TypeParagraph()
        $inTableOfContents = $true
      }
      if ($headingText -eq 'СКОРОЧЕННЯ ТА УМОВНІ ПОЗНАКИ') { $inTableOfContents = $false }
      $lineIndex++
      continue
    }
    if ($inTableOfContents -and $line -match '^Автоматичний зміст Word') {
      $lineIndex++
      continue
    }
    $plainText = Get-PlainText $line.Trim()
    if ($plainText -match '^\*\*Рисунок|^\*\*Таблиця|^\*\*Лістинг') {
      Add-Text $plainText 'Normal' 1 $false $false
      $selection.Range.Font.Bold = -1
      $selection.Range.Font.Size = 12
      $selection.Range.Font.Name = 'Times New Roman'
      $selection.ParagraphFormat.FirstLineIndent = 0
      $lineIndex++
      continue
    }
    if ($plainText -match '^\*\*') {
      $plainText = $plainText -replace '^\*\*(.*?)\*\*$', '$1'
      Add-Text $plainText 'Normal' 1 $false $false
      $selection.Range.Font.Bold = -1
      $selection.ParagraphFormat.FirstLineIndent = 0
      $lineIndex++
      continue
    }
    if ($plainText -match '^\d+\.\s') {
      Add-Text $plainText 'Normal' 3 $false $false
      $lineIndex++
      continue
    }
    if ($plainText -match '^-\s') {
      Add-Text ($plainText -replace '^-\s', '• ') 'Normal' 3 $false $false
      $selection.ParagraphFormat.FirstLineIndent = $script:word.CentimetersToPoints(-0.4)
      $selection.ParagraphFormat.LeftIndent = $script:word.CentimetersToPoints(0.6)
      $lineIndex++
      continue
    }
    if ($plainText -match '^>\s') {
      Add-Text ($plainText -replace '^>\s', '') 'Normal' 3 $false $false
      $selection.Range.Font.Italic = -1
      $selection.ParagraphFormat.LeftIndent = $word.CentimetersToPoints(0.5)
      $selection.ParagraphFormat.FirstLineIndent = 0
      $lineIndex++
      continue
    }
    if ($fileName -eq '01_front_matter.md' -and $coverPage) {
      Add-Text $plainText 'Normal' 1 $false $true
    } else {
      Add-Text $plainText 'Normal' 3 $false $false
    }
    $lineIndex++
  }
}

if ($inCode) { throw 'Незакритий блок коду в Markdown.' }
$document.Fields.Update() | Out-Null
foreach ($toc in $document.TablesOfContents) { $toc.Update() }
$document.Repaginate()
$pageCount = $document.ComputeStatistics(2)
$document.Content.Find.ClearFormatting()
$document.Content.Find.Replacement.ClearFormatting()
$document.Content.Find.Text = '___ с.'
$document.Content.Find.Replacement.Text = "$pageCount с."
$document.Content.Find.Forward = $true
$document.Content.Find.Wrap = 1
$document.Content.Find.Format = $false
$document.Content.Find.MatchCase = $false
$document.Content.Find.MatchWholeWord = $false
$document.Content.Find.Execute('___ с.', $false, $false, $false, $false, $false, $true, 1, $false, "$pageCount с.", 2) | Out-Null
$document.Content.Find.Execute('___ p.', $false, $false, $false, $false, $false, $true, 1, $false, "$pageCount p.", 2) | Out-Null
$document.Fields.Update() | Out-Null
foreach ($toc in $document.TablesOfContents) { $toc.Update() }
$document.Repaginate()
$pageCount = $document.ComputeStatistics(2)
$startPage = 0
$endPage = 0
foreach ($paragraph in $document.Paragraphs) {
  $paragraphText = $paragraph.Range.Text.Trim([char]13, [char]7, ' ')
  if ($paragraph.OutlineLevel -eq 1 -and $paragraphText -eq 'ВСТУП') {
    $startPage = $paragraph.Range.Information(3)
  }
  if ($paragraph.OutlineLevel -eq 1 -and $paragraphText -eq 'ПЕРЕЛІК ДЖЕРЕЛ ПОСИЛАННЯ') {
    $endPage = $paragraph.Range.Information(3)
  }
}
$mainPageCount = $endPage - $startPage
$document.SaveAs2($outputPath, 12)
$imageCount = $document.InlineShapes.Count
$tableCount = $document.Tables.Count
$document.Close(0)
$word.Quit()
[void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($document)
[void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($word)
Get-Item -LiteralPath $outputPath | Select-Object FullName, Length
"Pages: $pageCount; main text pages: $mainPageCount; embedded images: $imageCount; tables: $tableCount"
