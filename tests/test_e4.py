"""Offline tests for the inline Lambda source. Run with unittest discovery."""
import json
import os
import sys
import textwrap
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Barrier, Lock
from unittest.mock import Mock, patch

TEMPLATE = Path(__file__).resolve().parents[1] / 'infra/luanti-autoheal.yaml'


def inline_programs():
    lines = TEMPLATE.read_text().splitlines()
    for index, line in enumerate(lines):
        if line.strip() == 'ZipFile: |':
            indent = len(line) - len(line.lstrip())
            block = []
            for body in lines[index + 1:]:
                if body.strip() and len(body) - len(body.lstrip()) <= indent:
                    break
                block.append(body)
            yield textwrap.dedent('\n'.join(block))


class E4Tests(unittest.TestCase):
    def test_inline_python_syntax(self):
        programs = list(inline_programs())
        self.assertGreaterEqual(len(programs), 2)
        for program in programs:
            compile(program, str(TEMPLATE), 'exec')

    def setUp(self):
        self.s3 = Mock()
        sdk = Mock()
        sdk.client.return_value = self.s3
        self.fn = {}
        source = next(s for s in inline_programs() if 'def e4_record' in s)
        with patch.dict(sys.modules, boto3=sdk):
            exec(compile(source, str(TEMPLATE), 'exec'), self.fn)
        self.issue = self.fn['gh_issue'] = Mock(return_value=None)
        self.ctx = Mock()
        self.ctx.get_remaining_time_in_millis.return_value = 50000
        self.key = self.fn['E4_KEY']
        self.record = {'eventSource': 'aws:s3', 'eventName': 'ObjectRemoved:DeleteMarkerCreated',
                       's3': {'bucket': {'name': 'test'}, 'object': {
                           'key': 'world%2Fworld.tar.gz', 'versionId': 'marker'}}}
        common = {'Key': self.key, 'LastModified': 'same-second'}
        self.marker = {'DeleteMarkers': [dict(common, VersionId='marker', IsLatest=True)],
                       'IsTruncated': True, 'NextKeyMarker': self.key, 'NextVersionIdMarker': 'marker'}
        self.data = {'Versions': [dict(common, VersionId='data', IsLatest=False, Size=7)]}
        self.pages = self.s3.get_paginator.return_value.paginate
        self.pages.return_value = [self.marker, self.data]
        self.s3.delete_object.return_value = {'VersionId': 'marker', 'DeleteMarker': True}
        self.s3.head_object.return_value = {'VersionId': 'data', 'ContentLength': 7}

    def invoke(self, *groups):
        envelopes = [{'EventSource': 'aws:sns', 'Sns': {'Message': json.dumps({'Records': records})}}
                     for records in groups or ([self.record],)]
        with patch.dict(os.environ, BUCKET='test', INSTANCE_ID='', SG_ID=''):
            self.fn['handler']({'Records': envelopes}, self.ctx)

    def test_nested_records_and_equal_timestamps(self):
        permanent = dict(self.record, eventName='ObjectRemoved:Delete')
        self.invoke([permanent], [permanent, self.record])
        self.pages.assert_called_with(Bucket='test', Prefix=self.key, PaginationConfig={'PageSize': 1})
        self.s3.delete_object.assert_called_once_with(Bucket='test', Key=self.key, VersionId='marker')
        self.issue.assert_called_once()

    def test_unrelated_events(self):
        for bucket, key, version in [('other', self.key, 'marker'), ('test', self.key+'x', 'marker'),
                                     ('test', self.key, None), ('test', self.key, 'null')]:
            self.record['s3'] = {'bucket': {'name': bucket}, 'object': {'key': key, 'versionId': version}}
            self.invoke()
        self.pages.assert_not_called()

    def test_ambiguous_order_or_missing_data(self):
        for pages in ([self.marker], [self.marker, self.marker], [dict(self.marker, **self.data)],
                      [dict(self.marker, NextVersionIdMarker=None), self.data]):
            self.pages.return_value = pages
            self.invoke()
        self.s3.delete_object.assert_not_called()

    def test_new_write_before_delete(self):
        self.pages.side_effect = [[self.marker, self.data], [self.data]]
        self.invoke()
        self.s3.delete_object.assert_not_called()

    def test_replay(self):
        self.invoke()
        self.pages.return_value = [self.data]
        self.invoke()
        self.assertEqual(self.s3.delete_object.call_count, 1)
        self.issue.assert_called_once()

    def test_overlapping_invocations(self):
        gate = Barrier(2)
        lock = Lock()
        responses = iter([self.s3.delete_object.return_value, {}])

        def delete(**args):
            self.assertEqual(args, dict(Bucket='test', Key=self.key, VersionId='marker'))
            gate.wait(timeout=4)
            with lock:
                return next(responses)

        self.s3.delete_object.side_effect = delete
        with ThreadPoolExecutor(2) as pool:
            jobs = [pool.submit(self.fn['e4_record'], self.s3, 'test', self.record, self.ctx)
                    for _ in range(2)]
        self.assertEqual(sum(isinstance(job.exception(), RuntimeError) for job in jobs), 1)
        self.issue.assert_called_once()

    def test_delete_response_lost_then_replayed(self):
        self.s3.delete_object.side_effect = TimeoutError()
        with self.assertRaises(RuntimeError):
            self.invoke()
        self.pages.return_value = [self.data]
        self.invoke()
        self.assertEqual(self.s3.delete_object.call_count, 1)
        self.issue.assert_not_called()

    def test_head_timeout(self):
        self.s3.head_object.side_effect = TimeoutError()
        with self.assertRaises(RuntimeError):
            self.invoke()
        self.issue.assert_not_called()

    def test_changed_or_empty_current_version(self):
        for version, size in [('new', 7), ('data', 0)]:
            self.s3.head_object.return_value = dict(VersionId=version, ContentLength=size)
            self.invoke()
        self.issue.assert_not_called()
